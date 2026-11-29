import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { createRng } from "../../../../../core/common/rng.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { allows } from "../../../../../core/restriction.js";
import {
    resolveAttackPeriod,
    setExecutionState,
} from "../../../../../core/unit/capability/action/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { pay } from "../../../../../core/unit/capability/skill/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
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
    const bonus = skillBonus(skill);
    const debuff = skill.type === "SCRATCH" ? scratchDebuff(skill.reduction) : null;

    return createWithState<object, Swing, Mousse>({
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
            state = faceTarget(state, host, swing);
            const unit = host.get(state);
            if (unit?.lifecycle !== "ACTIVE" || ref(swing).get(state)?.lifecycle !== "ACTIVE") {
                return state;
            }

            const rng = createRng(state.execution.rngState);
            const secondHit = doubleChance > 0 && rng.chance(doubleChance);
            state = replaceIn(state, ["execution", "rngState"], rng.state());
            const timing = secondHit
                ? sample(doubleTiming, resolveAttackPeriod(unit), swing.startedAtTick)
                : swing.state.timing;
            let scratch = false;
            if (
                skill.type === "SCRATCH" &&
                allows(state, { self: unit }, unit.skill.activationRestrictions)
            ) {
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
                timing,
                data: { secondHit, scratch },
            });

            return scratch
                ? install(state, host, bonus, {
                      source: host,
                      scopes: [ref(current)],
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state
                : state;
        },
        output(state, host, swing) {
            const target = swing.state.targets[0];
            const enemy = target.get(state);
            if (
                swing.state.data.scratch &&
                debuff &&
                skill.type === "SCRATCH" &&
                enemy?.lifecycle === "ACTIVE" &&
                hasOffense(enemy)
            ) {
                state = install(state, ref(enemy), debuff, {
                    source: host,
                    scopes: [],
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

            return normalAttack(state, host, target, "MELEE", "ARTS").state;
        },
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
    });
}
