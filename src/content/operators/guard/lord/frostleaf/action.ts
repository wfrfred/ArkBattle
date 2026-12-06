import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as rng from "../../../../../core/battle/rng.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import {
    definition,
    prepare,
    hasTarget,
    impact,
    selectTargets,
    type Hit as LordHit,
    type Swing as LordSwing,
} from "../action.js";
import { applyEffects, type HitEffects } from "./effect.js";
import type { Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import type { Frostleaf } from "./unit.js";

interface Swing extends LordSwing {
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
    const normal = definition<Frostleaf, Swing, Hit>({
        id: "normal-attack",
        type: "PHYSICAL",
        prepare(state, host) {
            const source = host.get(state)!;
            const prepared = prepare(state, source, {
                count: 1,
                meleeTiming: melee,
                rangedTiming: ranged,
                rangedScale,
            });

            return {
                state,
                value: { ...prepared, data: { ...prepared.data, skillActive: active(source) } },
            };
        },
        sample(state, swing, hit) {
            const bindRoll = rollBind(state, swing.skillActive);
            const coldRoll = rollCold(bindRoll.state);

            return {
                state: coldRoll.state,
                value: {
                    ...hit,
                    slow: swing.skillActive,
                    bind: bindRoll.value,
                    cold: coldRoll.value,
                },
            };
        },
        impact: hitTarget,
        launch: (state, host, receiver, hit) =>
            (hit.slow ? launchSkill : launchNormal)(state, host, receiver, hit),
    });

    if (skill.type === "S1") {
        return replacement.create<object, Swing, Frostleaf>({
            ...normal,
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
        action: createPrepared(normal),
        skill: createSkill(skill),
    };
}
