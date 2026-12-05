import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { createRng } from "../../../../../core/common/rng.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { allows } from "../../../../../core/restriction.js";
import {
    type Execution,
    resolveAttackPeriod,
    setExecutionState,
} from "../../../../../core/unit/capability/action/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { pay } from "../../../../../core/unit/capability/skill/index.js";
import {
    createWithState,
    faceTarget,
    type StatefulDefinition,
    type State as AttackState,
} from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import { scratchDebuff, skillBonus } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Mousse } from "./unit.js";

interface Swing {
    readonly secondHit: boolean;
    readonly scratch: boolean;
}

const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    releaseTicks: 14,
    minScale: 0,
    maxScale: 1.1,
};
const doubleTiming: AttackSpeedTiming = { ...normalTiming, releaseTicks: 11 };

export function create({ skill, doubleChance }: Parameters) {
    const rollDouble =
        doubleChance === 0
            ? (state: BattleState) => ({ state, value: false })
            : (state: BattleState) => {
                  const rng = createRng(state.execution.rngState);
                  const value = rng.chance(doubleChance);

                  return { state: replaceIn(state, ["execution", "rngState"], rng.state()), value };
              };

    function begin(state: BattleState, host: Ref<Mousse>, swing: Execution<AttackState<Swing>>) {
        state = faceTarget(state, host, swing);
        const unit = host.get(state)!;
        const rolled = rollDouble(state);
        state = rolled.state;
        const secondHit = rolled.value;
        const timing = secondHit
            ? sample(doubleTiming, resolveAttackPeriod(unit), swing.startedAtTick)
            : swing.state.timing;

        return { state, timing, secondHit };
    }

    const base: StatefulDefinition<object, Swing, Mousse> = {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: normalTiming,
        initialize: (state) => ({ state, value: {} }),
        select: (state, host) => {
            const self = host.get(state);

            return {
                state,
                value: self ? selectNormalMeleeTargets(state, self, self.range.tiles, 1) : [],
            };
        },
        prepare: (state) => ({ state, value: { secondHit: false, scratch: false } }),
        onStart(state, host, swing) {
            const started = begin(state, host, swing);

            return setExecutionState(started.state, ref(swing), {
                ...swing.state,
                timing: started.timing,
                data: { secondHit: started.secondHit, scratch: false },
            });
        },
        output: (state, host, swing) =>
            normalAttack(state, host, swing.state.targets[0], "MELEE", "ARTS").state,
        afterOutput(state, _host, swing) {
            if (!swing.state.data.secondHit) {
                return state;
            }

            // The replacement swing has two OnAttack events at frames 11 and 19 of the same 36-frame animation.
            const timing = swing.state.timing;

            return setExecutionState(state, ref(swing), {
                ...swing.state,
                released: false,
                timing: {
                    ...timing,
                    releaseAtTick: swing.startedAtTick + (timing.durationTicks * 19) / 36,
                },
                data: { ...swing.state.data, secondHit: false },
            });
        },
    };
    if (skill.type !== "S1") {
        return createWithState(base);
    }

    const bonus = skillBonus(skill);
    const debuff = scratchDebuff(skill.reduction);

    return createWithState({
        ...base,
        onStart(state, host, swing) {
            const started = begin(state, host, swing);
            state = started.state;
            const unit = host.get(state)!;
            let scratch = false;
            if (allows(state, { self: unit }, unit.skill.activationRestrictions)) {
                const payment = pay(state, host, skill.cost);
                state = payment.state;
                scratch = payment.value.type === "APPLIED";
            }

            const current = ref(swing).get(state);
            if (current?.lifecycle !== "ACTIVE" || host.get(state)?.lifecycle !== "ACTIVE") {
                return state;
            }

            state = setExecutionState(state, ref(current), {
                ...current.state,
                timing: started.timing,
                data: { secondHit: started.secondHit, scratch },
            });

            return scratch
                ? install(state, host, bonus, {
                      source: host,
                      scopes: [ref(current)],
                      resistable: false,
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state
                : state;
        },
        output(state, host, swing, action) {
            const target = swing.state.targets[0].get(state);
            if (swing.state.data.scratch && target?.lifecycle === "ACTIVE" && hasOffense(target)) {
                state = install(state, ref(target), debuff, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    expiration: { type: "DEADLINE", tick: state.tick + skill.debuffTicks },
                    enabled: true,
                }).state;

                if (
                    ref(swing).get(state)?.lifecycle !== "ACTIVE" ||
                    host.get(state)?.lifecycle !== "ACTIVE"
                ) {
                    return state;
                }
            }

            return base.output(state, host, swing, action);
        },
    });
}
