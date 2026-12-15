import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import type { Mousse } from "./unit.js";
import { artsOutput } from "../attack.js";

const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0.1,
    maxScale: 1.1,
};
const doubleTiming: ScaledAttackTiming = {
    ...normalTiming,
    triggers: [
        { type: "RELEASE", offsetTicks: 11 },
        { type: "RELEASE", offsetTicks: 19 },
    ],
};

export function swing<S extends object>(
    doubleChance: number,
    data: () => S,
): PreparedAttackDefinition<object, S, Mousse> {
    const rollDouble =
        doubleChance === 0
            ? (battle: BattleState) => ({ state: battle, value: false })
            : (battle: BattleState) => rng.chance(battle, doubleChance);

    return {
        ...normalMeleeSlot,
        prepare(battle, host) {
            const self = host.get(battle)!;
            const targets = melee(battle, self, resolveRange(self), 1);
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            const rolled = rollDouble(battle);

            return {
                state: rolled.state,
                value: {
                    hitType: "ARTS",
                    targets,
                    timing: rolled.value ? doubleTiming : normalTiming,
                    data: data(),
                },
            };
        },
        onStart: faceTarget,
        output: artsOutput,
    };
}

export function createNormal(doubleChance: number) {
    return createPrepared(swing(doubleChance, () => ({})));
}
