import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { optional, update, type Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../attack.js";
import type { Parameters } from "./parameters.js";
import { trigger } from "./projectile.js";
import type { Logos } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Target = Unit & vitality.Vitality;

interface Focus {
    readonly lock: Ref<effects.StackEffect<object, Target>> | null;
}

function createLock(skill: Skill): effects.StackDefinition<object, Target> {
    function slow(battle: BattleState, self: effects.StackEffect<object, Target>) {
        if (self.lifecycle !== "ACTIVE") {
            return battle;
        }

        return update(
            battle,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/lock`,
                    group: null,
                    value: [
                        modifier({ finalScaler: 1 + effects.stacks(self) * skill.speedPerStack }),
                    ],
                }),
            ),
        );
    }

    const id = "logos/lock";

    return {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            partition: (_battle, source) => source,
            maxCount: skill.maxStacks,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: slow,
        onStackChange: slow,
        onDisable(battle, self) {
            return update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/lock`),
                ),
            );
        },
    };
}

function clear(battle: BattleState, action: Ref<actions.Action<Focus>>) {
    const lock = action.get(battle)?.state.lock;
    if (!lock) {
        return battle;
    }

    return effects.remove(actions.setState(battle, action, { lock: null }), lock);
}

export function createS2(skill: Skill, evolution: Parameters["evolution"]) {
    const lock = createLock(skill);
    const action = createPrepared<Focus, object, Logos>({
        id: "logos/s2",
        normalAttack: true,
        period: { type: "FIXED", ticks: skill.period },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: { lock: null } }),
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const current = self.state.lock?.get(battle);
            const options = candidates(battle, unit);
            const bound =
                current?.lifecycle === "ACTIVE"
                    ? options.find((target) => ref(target) === current.ref.host)
                    : undefined;
            const targets =
                bound === undefined ? topK(options, 1, hatred(battle)).map(ref) : [ref(bound)];
            if (bound === undefined) {
                battle = clear(battle, ref(self));
            }

            return {
                state: battle,
                value: {
                    targets,
                    data: {},
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: skill.period,
                        triggers: [{ type: "RELEASE", offsetTicks: secondsToTicks(0.466) }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, reference) {
            const target = self.state.round.targets[0];
            const active = host.get(battle)?.skill.activation;
            const victim = target.get(battle);
            if (
                active?.lifecycle !== "ACTIVE" ||
                victim === undefined ||
                !vitality.living(victim)
            ) {
                return battle;
            }

            const installed = effects.install(battle, target, lock, {
                stackCount: 1,
                source: host,
                scopes: [ref(active)],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
            });
            battle = installed.state;

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return installed.value === null ? battle : effects.remove(battle, installed.value);
            }

            if (installed.value !== null) {
                battle = actions.setState(battle, reference, { lock: installed.value });
            }

            const attached = reference.get(battle)?.state.lock?.get(battle);
            const stacks = attached?.lifecycle === "ACTIVE" ? effects.stacks(attached) : 0;
            battle = trigger(battle, host, evolution);
            const unit = host.get(battle);
            if (unit === undefined || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    applyWay: "MELEE",
                    attackHit: roundHit(self.state.round),
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: resolveAttack(battle, unit),
                            multiplier: skill.baseScale + stacks * skill.scalePerStack,
                        },
                    },
                }),
            ).state;
        },
        onEnd: (battle, _host, _self, reference, end) =>
            end.type === "CANCELLED" ? clear(battle, reference) : battle,
    });
    const definition: Definition<object, object, Logos> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    vitality.setContribution("resistance", {
                        id: skill.id,
                        group: null,
                        value: [modifier({ addition: skill.resistance })],
                    }),
                );

                return resetAttack(battle, host, action);
            },
            onTick(battle, host) {
                const current = host.get(battle)!.action.actions.get(action)!;

                return current.execution === null ? clear(battle, ref(current)) : battle;
            },
            onEnd(battle, host) {
                const current = host.get(battle)!.action.actions.get(action)!;
                battle = clear(battle, ref(current));

                return resetAttack(
                    update(battle, host, vitality.removeContribution("resistance", skill.id)),
                    host,
                    "normal-attack",
                );
            },
        },
    };

    return { action, skill: definition };
}
