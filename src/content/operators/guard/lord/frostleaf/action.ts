import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { createRng, type Rng } from "../../../../../core/common/rng.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { impact, selectTargets, type Hit as LordHit } from "../action.js";
import { applyEffects, type HitEffects } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Frostleaf } from "./unit.js";

interface Swing {
    readonly type: "STARTING" | "MELEE" | "RANGED";
    readonly activation: skills.ActivationRef | null;
    readonly skillActive: boolean;
}

type Hit = HitEffects & LordHit;

const ranged: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 40,
    releaseTicks: 16,
    minScale: 0.1,
    maxScale: 1,
};
const melee: AttackSpeedTiming = { ...ranged, durationTicks: 35, releaseTicks: 15 };

export function createAttack(parameters: Parameters) {
    const { skill, cold, rangedScale } = parameters;
    const attach = applyEffects(parameters);
    const activate =
        skill.type === "S1"
            ? (state: BattleState, unit: Frostleaf) => skills.activate(state, ref(unit.skill), null)
            : (state: BattleState) => ({ state, value: null });
    const scale =
        skill.type === "S1"
            ? (activation: skills.ActivationRef | null, normal: number) =>
                  activation === null ? normal : skill.attackScale
            : (_activation: skills.ActivationRef | null, normal: number) => normal;
    const rollBind =
        skill.type === "S2"
            ? (rng: Rng, active: boolean) => active && rng.chance(skill.bindChance)
            : () => false;
    const rollCold = cold === null ? () => false : (rng: Rng) => rng.chance(cold.chance);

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

            return { state, value: source === undefined ? [] : selectTargets(state, source, 1) };
        },
        onStart(state, host, swing) {
            const unit = host.get(state)!;
            const blocked = unit.blocker.relations.some(
                (relation) => relation.blocked === swing.state.targets[0],
            );
            const activation = activate(state, unit);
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
                scale: scale(activation, normalScale),
                slow: skillActive,
                bind: rollBind(rng, skillActive),
                cold: rollCold(rng),
            };
            state = replaceIn(state, ["execution", "rngState"], rng.state());

            if (way === "MELEE") {
                return hitTarget(state, host, ref(receiver), hit);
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

export function accepts(
    battle: BattleState,
    host: Ref<Frostleaf>,
    attack: ReturnType<typeof createAttack>,
) {
    return host.get(battle)!.action.actions.get(attack)!.execution?.state.data.type === "STARTING";
}
