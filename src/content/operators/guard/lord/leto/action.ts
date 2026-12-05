import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { impact, selectTargets, type Hit } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Leto } from "./unit.js";

const ranged: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 39,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
    minScale: 0.1,
    maxScale: null,
};
const meleeOrSkill: AttackSpeedTiming = {
    ...ranged,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
};

interface Swing {
    readonly way: "MELEE" | "RANGED";
    readonly skillActive: boolean;
}

export function createAttack(parameters: Parameters) {
    const { skill, rangedScale } = parameters;
    const bolt = createBolt<Leto, Hit>("projectile_chr_leto", 10, impact);
    const skillBolt =
        skill.type === "S2" ? createBolt<Leto, Hit>("projectile_chr_leto_s2", 10, impact) : bolt;
    const active =
        skill.type === "S2" ? (unit: Leto) => unit.skill.activation !== null : () => false;
    const count = skill.type === "S2" ? skill.count : 1;

    return createWithState<object, Swing, Leto>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "ALL",
        timing: ranged,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({ state: battle, value: { way: "RANGED", skillActive: false } }),
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value:
                    unit === undefined ? [] : selectTargets(battle, unit, active(unit) ? count : 1),
            };
        },
        onStart(battle, host, self) {
            const source = host.get(battle);
            if (source === undefined) {
                return battle;
            }

            const skillActive = active(source);
            const isMelee = source.blocker.relations.some(
                (relation) => relation.blocked === self.state.targets[0],
            );
            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                timing: sample(
                    skillActive || isMelee ? meleeOrSkill : ranged,
                    actions.resolveAttackPeriod(source),
                    self.startedAtTick,
                ),
                data: { way: isMelee ? "MELEE" : "RANGED", skillActive },
            });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self) {
            const { way, skillActive } = self.state.data;

            for (const target of self.state.targets) {
                const source = host.get(battle);
                const receiver = target.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver)) {
                    continue;
                }

                const hit: Hit = {
                    type: "PHYSICAL",
                    power: resolveAttack(battle, source),
                    way,
                    scale: way === "MELEE" || skillActive ? 1 : rangedScale,
                };
                battle =
                    way === "MELEE"
                        ? impact(battle, host, ref(receiver), hit)
                        : (skillActive ? skillBolt : bolt)(battle, host, ref(receiver), hit);
            }

            return battle;
        },
    });
}
