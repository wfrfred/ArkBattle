import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { createRng } from "../../../../../core/common/rng.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import { blockedMeleeCandidates } from "../../../targeting.js";
import { applyEffects, type HitEffects } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Frostleaf } from "./unit.js";

interface Swing {
    readonly type: "STARTING" | "MELEE" | "RANGED";
    readonly activation: skills.ActivationRef | null;
    readonly skillActive: boolean;
}

interface Hit extends HitEffects {
    readonly way: "MELEE" | "RANGED";
    readonly power: number;
    readonly scale: number;
}

const ranged: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 40,
    releaseTicks: 16,
    minScale: 0.1,
    maxScale: 1,
};
const melee: AttackSpeedTiming = { ...ranged, durationTicks: 35, releaseTicks: 15 };

function target(state: BattleState, unit: Frostleaf, range: Parameters["range"]) {
    const first = blockedMeleeCandidates(state, unit).find(() => true);
    if (first !== undefined) {
        return [ref(first)];
    }

    const direction = unit.occupancy.direction;
    const candidates = rangeDamageCandidates(state, unit, {
        origin: unit.position,
        range: direction === null ? [] : fromTiles(range, direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });

    return topK(candidates, 1, hatred(state)).map(ref);
}

export function createAttack(parameters: Parameters) {
    const { skill, range, cold, rangedScale } = parameters;
    const attach = applyEffects(parameters);

    function impact(
        state: BattleState,
        host: Ref<Frostleaf>,
        target: Ref<Unit & Vitality>,
        hit: Hit,
    ) {
        state = attach(state, host.get(state) === undefined ? null : host, target, hit);
        const source = host.get(state);
        if (hit.way === "MELEE" && source?.lifecycle !== "ACTIVE") {
            return state;
        }

        const current = source === undefined ? null : host;

        return normalDamage(state, {
            source: current,
            killer: current,
            target,
            applyWay: hit.way,
            type: "PHYSICAL",
            power: source === undefined ? hit.power : resolveAttack(state, source),
            multiplier: hit.scale,
        }).state;
    }

    const launchNormal = createBolt("projectile_frostl", 10, impact);
    const launchSkill = createBolt("projectile_frostl_s1", 10, impact);

    return createWithState<object, Swing, Frostleaf>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "ALL",
        timing: ranged,
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: { type: "STARTING", activation: null, skillActive: false },
        }),
        select(state, host) {
            const source = host.get(state);

            return { state, value: source === undefined ? [] : target(state, source, range) };
        },
        onStart(state, host, swing) {
            const unit = host.get(state)!;
            const blocked = unit.blocker.relations.some(
                (relation) => relation.blocked === swing.state.targets[0],
            );
            const activation =
                skill.type === "S1"
                    ? skills.activate(state, ref(unit.skill), null)
                    : { state, value: null };
            state = activation.state;
            const self = ref(swing).get(state);
            const current = host.get(state);
            if (self?.lifecycle !== "ACTIVE" || current?.lifecycle !== "ACTIVE") {
                return activation.value === null ? state : skills.finish(state, activation.value);
            }

            const isMelee = blocked && activation.value === null;
            state = actions.setExecutionState(state, ref(self), {
                ...self.state,
                timing: isMelee
                    ? sample(melee, actions.resolveAttackPeriod(current), self.startedAtTick)
                    : self.state.timing,
                data: {
                    type: isMelee ? "MELEE" : "RANGED",
                    activation: activation.value,
                    skillActive: current.skill.activation !== null,
                },
            });

            return faceTarget(state, host, self);
        },
        output(state, host, swing) {
            const source = host.get(state);
            const receiver = swing.state.targets[0].get(state);
            const { type: way, skillActive, activation } = swing.state.data;
            if (
                source?.lifecycle !== "ACTIVE" ||
                receiver?.lifecycle !== "ACTIVE" ||
                !hasVitality(receiver) ||
                way === "STARTING"
            ) {
                return state;
            }

            const rng = createRng(state.execution.rngState);
            const normalScale = way === "RANGED" ? rangedScale : 1;
            const hit: Hit = {
                way,
                power: resolveAttack(state, source),
                scale: activation !== null && skill.type === "S1" ? skill.attackScale : normalScale,
                slow: skillActive,
                bind: skill.type === "S2" && skillActive && rng.chance(skill.bindChance),
                cold: cold !== null && rng.chance(cold.chance),
            };
            state = replaceIn(state, ["execution", "rngState"], rng.state());

            if (way === "MELEE") {
                return impact(state, host, ref(receiver), hit);
            }

            const launch = skillActive ? launchSkill : launchNormal;

            return launch(state, host, ref(receiver), hit);
        },
        onEnd: (state, _host, swing) =>
            swing.state.data.activation === null
                ? state
                : skills.finish(state, swing.state.data.activation),
    });
}
