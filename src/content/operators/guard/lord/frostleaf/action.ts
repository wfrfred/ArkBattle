import type { State as BattleState, Result } from "../../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as rng from "../../../../../core/battle/rng.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    type Prepared,
    type State,
} from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hasTarget, impact, selectTargets, type Hit as LordHit } from "../action.js";
import { applyEffects, type HitEffects } from "./effect.js";
import type { Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import type { Frostleaf } from "./unit.js";

interface Swing {
    readonly way: "MELEE" | "RANGED";
    readonly scale: number;
    readonly skillActive: boolean;
}

type Hit = HitEffects & LordHit;

const ranged: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};
const melee: AttackSpeedTiming = {
    ...ranged,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
};
const s1Timing: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createAttack(parameters: Parameters) {
    const { skill, cold, rangedScale } = parameters;
    const attach = applyEffects(parameters);
    const active =
        skill.type === "S2" ? (unit: Frostleaf) => unit.skill.activation !== null : () => false;
    const rollBind =
        skill.type === "S2"
            ? (state: BattleState, skillActive: boolean) =>
                  skillActive ? rng.chance(state, skill.bindChance) : { state, value: false }
            : (state: BattleState) => ({ state, value: false });
    const rollCold =
        cold === null
            ? (state: BattleState) => ({ state, value: false })
            : (state: BattleState) => rng.chance(state, cold.chance);

    function hitTarget(
        state: BattleState,
        host: Ref<Frostleaf>,
        target: Ref<Unit & Vitality>,
        hit: Hit,
    ) {
        state = attach(state, host.get(state) === undefined ? null : host, target, hit);

        return impact(state, host, target, hit);
    }

    const launchNormal = createBolt("projectile_frostl", 10, hitTarget);
    const launchSkill = createBolt("projectile_frostl_s1", 10, hitTarget);
    const slot = {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" as const },
        applyWay: "ALL" as const,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };

    const normal = {
        prepare(state: BattleState, host: Ref<Frostleaf>): Result<Prepared<Swing>> {
            const source = host.get(state)!;
            const targets = selectTargets(state, source, 1);
            const blocked = source.blocker.relations.some(
                (relation) => relation.blocked === targets[0],
            );

            return {
                state,
                value: {
                    targets,
                    timing: blocked ? melee : ranged,
                    data: {
                        way: blocked ? "MELEE" : "RANGED",
                        scale: blocked ? 1 : rangedScale,
                        skillActive: active(source),
                    },
                },
            };
        },
        onStart: faceTarget,
        output(state: BattleState, host: Ref<Frostleaf>, swing: Execution<State<Swing>>) {
            const source = host.get(state);
            const receiver = swing.state.targets[0].get(state);
            const { way, skillActive, scale } = swing.state.data;
            if (
                source?.lifecycle !== "ACTIVE" ||
                receiver?.lifecycle !== "ACTIVE" ||
                !hasVitality(receiver)
            ) {
                return state;
            }

            const power = resolveAttack(state, source);
            const bindRoll = rollBind(state, skillActive);
            const coldRoll = rollCold(bindRoll.state);
            const hit: Hit = {
                way,
                type: "PHYSICAL",
                power,
                scale,
                slow: skillActive,
                bind: bindRoll.value,
                cold: coldRoll.value,
            };
            state = coldRoll.state;

            if (way === "MELEE") {
                return hitTarget(state, host, ref(receiver), hit);
            }

            const launch = skillActive ? launchSkill : launchNormal;

            return launch(state, host, ref(receiver), hit);
        },
    };

    if (skill.type === "S1") {
        return replacement.create<object, Swing, Frostleaf>({
            ...slot,
            skill,
            normal,
            enhanced: {
                ...normal,
                hasTarget,
                prepare(state, host) {
                    return {
                        state,
                        value: {
                            targets: selectTargets(state, host.get(state)!, 1),
                            timing: s1Timing,
                            data: { way: "RANGED", scale: skill.attackScale, skillActive: true },
                        },
                    };
                },
            },
        });
    }

    return {
        action: createPrepared<object, Swing, Frostleaf>({ ...slot, ...normal }),
        skill: createSkill(skill),
    };
}
