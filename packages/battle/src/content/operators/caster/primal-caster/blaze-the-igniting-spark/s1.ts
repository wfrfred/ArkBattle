import type { State } from "../../../../../core/battle/index.js";
import { createRequest } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import * as effects from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    profession,
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    living,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { dealWithInjury } from "../trait.js";
import type { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Blaze } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

type Ally = Unit & Sided & Vitality;

const operator = profession(
    ["VANGUARD", "GUARD", "DEFENDER", "SNIPER", "CASTER", "MEDIC", "SUPPORTER", "SPECIALIST"],
    false,
);
const maxHp = (unit: Ally) => resolveMaxHp(unit.definition.vitality, unit.vitality);

function select(battle: State, source: Blaze) {
    const allies = all(battle)
        .filter(hasSide)
        .filter(side("ALLY"))
        .filter(living)
        .filter(isPresent)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(allowsRestrictions(battle, source))
        .filter(operator)
        .filter(targeting.inRange(source.position, resolveRange(source)));

    return topK(allies, 1, (a, b) => maxHp(b) - maxHp(a)).map(ref);
}

interface Ring {
    readonly power: number;
    readonly next: number;
}

const id = "blaze2/ring";

function isRing(effect: effects.Effect): effect is effects.Effect<Ring, Ally> {
    return effect.definition.id === id;
}

function ring(skill: Skill, power: number): effects.Definition<Ring, Ally> {
    return {
        id,
        group: { id, type: "EXTEND" },
        initialize: (battle) => ({ power, next: battle.tick + skill.intervalTicks }),
        onTick(battle, self) {
            const owner = self.ref.host.get(battle);
            if (battle.tick < self.state.next || !owner) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                ...self.state,
                next: self.state.next + skill.intervalTicks,
            });

            if (!isPresent(owner)) {
                return battle;
            }

            const targets = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(owner.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: skill.radius },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const request = createRequest({
                    source: null,
                    target,
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "ARTS", attack: { power: self.state.power } },
                });
                battle = dealWithInjury(battle, request, "BURN", skill.epRatio).state;
            }

            return battle;
        },
    };
}

export function createS1(skill: Skill, normal: ReturnType<typeof createNormal>) {
    const action = createPrepared<object, skills.ActivationRef, Blaze, Ally>({
        id: "blaze2/s1",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: null,
                    targets: select(battle, source),
                    data: ref(active),
                    timing: {
                        type: "FIXED",
                        durationTicks: 38,
                        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            const power = resolveAttack(battle, host.get(battle)!) * skill.scale;
            const result = effects.install(battle, target, ring(skill, power), {
                source: host,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + skill.durationTicks },
            });
            const current = result.value?.get(result.state);

            // Refresh the cached damage without resetting the existing pulse clock.
            return !current || !isRing(current) || current.state.power === power
                ? result.state
                : effects.setState(result.state, ref(current), { ...current.state, power });
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data, end),
    });
    const definition: skills.Definition<object, object, Blaze> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => select(battle, host.get(battle)!).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), action, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
                    (state) => state.round.data,
                    "INTERRUPTED",
                );
                const unit = host.get(battle);

                return unit?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(unit.action.actions.get(normal)!))
                    : battle;
            },
        },
    };

    return { skill: definition, action };
}
