import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { allows } from "../../../../../core/restriction.js";
import { setExecutionState } from "../../../../../core/unit/capability/action/index.js";
import { hasOffense } from "../../../../../core/unit/capability/offense/index.js";
import { pay } from "../../../../../core/unit/capability/skill/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import { scratchDebuff, skillBonus } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Mousse } from "./unit.js";

interface Swing {
    readonly scratch: boolean;
}

const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0,
    maxScale: 1.1,
};
const doubleTiming: AttackSpeedTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 11 },
        { type: "RELEASE", offsetTicks: 19 },
    ],
};

export function create({ skill, doubleChance }: Parameters) {
    const rollDouble =
        doubleChance === 0
            ? (state: BattleState) => ({ state, value: false })
            : (state: BattleState) => rng.chance(state, doubleChance);

    const base: PreparedDefinition<object, Swing, Mousse> = {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const unit = host.get(state)!;
            const targets = selectNormalMeleeTargets(state, unit, unit.range.tiles, 1);
            if (targets.length === 0) {
                return { state, value: null };
            }

            const rolled = rollDouble(state);

            return {
                state: rolled.state,
                value: {
                    targets,
                    timing: rolled.value ? doubleTiming : normalTiming,
                    data: { scratch: false },
                },
            };
        },
        onStart: faceTarget,
        output: (state, host, swing) =>
            normalAttack(state, host, swing.state.targets[0], "MELEE", "ARTS").state,
    };
    if (skill.type !== "S1") {
        return createPrepared(base);
    }

    const bonus = skillBonus(skill);
    const debuff = scratchDebuff(skill.reduction);

    return createPrepared({
        ...base,
        onStart(state, host, swing) {
            state = faceTarget(state, host, swing);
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
                data: { scratch },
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
        output(state, host, swing, action, segmentIndex) {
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

            return base.output(state, host, swing, action, segmentIndex);
        },
    });
}
