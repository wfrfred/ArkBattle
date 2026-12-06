import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import {
    createPrepared,
    faceTarget,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Mousse } from "./unit.js";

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

export function swing<S extends object>(
    doubleChance: number,
    data: () => S,
): PreparedDefinition<object, S, Mousse> {
    const rollDouble =
        doubleChance === 0
            ? (state: BattleState) => ({ state, value: false })
            : (state: BattleState) => rng.chance(state, doubleChance);

    return {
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
                    data: data(),
                },
            };
        },
        onStart: faceTarget,
        output: (state, host, swing) => {
            const receiver = swing.state.targets[0].get(state);
            if (receiver === undefined || !living(receiver)) {
                return state;
            }

            const source = host.get(state)!;
            const request = createRequest({
                source: host,
                target: ref(receiver),
                applyWay: "MELEE",
                parameters: { type: "ARTS", attack: { power: resolveAttack(state, source) } },
            });

            return applyDamage(request, calculateDamage(state, request, null), null).state;
        },
    };
}

export function createNormal(doubleChance: number) {
    return createPrepared(swing(doubleChance, () => ({})));
}
