import type { State as BattleState } from "../../../../../core/battle/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { frozenHolder, isCold, isFrozen } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    setActivationState,
    type Definition,
} from "../../../../../core/unit/capability/skill/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import * as attack from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { directAttack, candidates, volley } from "../attack.js";
import { enemyAura } from "../aura.js";
import { missile } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Gnosis } from "./unit.js";

type Hypothermia = Extract<Parameters["skill"], { type: "S3" }>;

const contact: effects.Definition<{ readonly checked: boolean }, Unit & Vitality> = {
    id: "gnosis/hold-freeze",
    group: null,
    initialize: () => ({ checked: false }),
    canEnable: (battle, self) => isFrozen(battle, self.ref.host),
    onEnable(battle, self) {
        if (self.state.checked) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), { checked: true });

        return effects.install(battle, self.ref.host, frozenHolder, {
            source: self.source,
            scopes: [ref(self)],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: true,
            durable: false,
        }).state;
    },
};

const clearFreeze: effects.Definition<object, Unit> = {
    id: "gnosis/clear-freeze",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) =>
        effects.removeMatching(
            battle,
            self.ref.host,
            (effect) => effect.definition.id === frozenHolder.id,
            "CLEARED",
        ),
};

function priority(battle: BattleState, target: Unit) {
    if (isFrozen(battle, ref(target))) {
        return 2;
    }

    return isCold(battle, ref(target)) ? 0 : 1;
}

function barrage(skill: Hypothermia, ice: Parameters["ice"]) {
    const fire = volley(missile("projectile_chr_gnosis_s3", 1, ice));

    return attack.createRelease<object, object, Gnosis>({
        id: "gnosis/barrage",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const owner = host.get(battle)!;
            if (!candidates(battle, owner).some(() => true)) {
                return { state: battle, value: null };
            }

            // The loop has no OnAttack. The event wait expires at this round's attack budget.
            const ticks = Math.max(1, roundToEven(actions.resolveAttackPeriod(owner)));

            return {
                state: battle,
                value: {
                    data: {},
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: ticks,
                        triggers: [{ type: "RELEASE", offsetTicks: ticks }],
                    },
                },
            };
        },
        output(battle, host, self) {
            const order = chain(
                (a: Unit, b: Unit) => priority(battle, a) - priority(battle, b),
                hatred(battle),
            );
            const targets = topK(candidates(battle, host.get(battle)!), skill.targets, order);

            return fire(
                battle,
                host,
                ref(self),
                targets.map(ref),
                attack.roundHit(self.state.round),
            );
        },
    });
}

interface Finale {
    readonly targets: readonly Ref<Unit & Vitality>[];
}

export function createS3(skill: Hypothermia, ice: Parameters["ice"]) {
    const field = enemyAura("gnosis/hypothermia", contact, living);
    const rapid = barrage(skill, ice);
    const strike = directAttack(
        skill.scale,
        (battle, source, receiver) =>
            effects.install(battle, receiver, clearFreeze, {
                source,
                scopes: [],
                expiration: effects.duration(secondsToTicks(0.01)),
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
    );
    const final = attack.createRelease<object, Finale, Gnosis>({
        id: "gnosis/final-attack",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const targets = candidates(battle, host.get(battle)!)
                .map(ref)
                .filter((target) => isFrozen(battle, target))
                .toArray();

            return {
                state: battle,
                value: {
                    data: { targets },
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 20,
                        triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                    },
                },
            };
        },
        output(battle, host, self) {
            const { round } = self.state;

            return strike(battle, host, ref(self), round.data.targets, attack.roundHit(round));
        },
    });
    const definition: Definition<object, { readonly field: Ref<effects.Effect> | null }, Gnosis> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { field: null },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = attack.resetAttack(battle, host, rapid);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    actions.setSpeedContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier({ addition: skill.speed })],
                    }),
                );

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                // The finale locks its list before the field is removed in onEnd.
                const installed = effects.install(battle, host, field, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                });
                if (ref(self).get(installed.state)?.lifecycle !== "ACTIVE") {
                    return installed.value
                        ? effects.remove(installed.state, installed.value)
                        : installed.state;
                }

                return setActivationState(installed.state, ref(self), { field: installed.value });
            },
            onEnd(battle, host, active, _skill, end) {
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
                battle = update(battle, host, actions.removeSpeedContribution(skill.id));
                const owner = host.get(battle);
                if (owner?.lifecycle === "ACTIVE") {
                    battle = actions.resetCooldown(
                        battle,
                        ref(owner.action.actions.get("normal-attack")!),
                    );

                    if (end.type === "FINISHED") {
                        battle = actions.start(battle, ref(owner.action.actions.get(final)!)).state;
                    }
                }

                return active.state.field ? effects.remove(battle, active.state.field) : battle;
            },
        },
    };

    return { rapid, final, skill: definition };
}
