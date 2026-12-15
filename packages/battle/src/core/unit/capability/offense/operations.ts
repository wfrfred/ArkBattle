import type { State as BattleState, Result } from "../../../battle/state.js";
import type { AttackHit } from "../../../battle/resource/damage.js";
import { chance } from "../../../battle/rng.js";
import type { Unit } from "../../unit.js";
import type { Offense, HitRateType } from "./capability.js";
import { resolveHitRate } from "./query.js";

export function sampleHit(
    battle: BattleState,
    self: Unit & Offense,
    type: HitRateType,
): Result<AttackHit> {
    const rate = resolveHitRate(battle, self, type);
    if (rate === 1) {
        return { state: battle, value: "HIT" };
    }

    const sampled = chance(battle, rate);

    return { state: sampled.state, value: sampled.value ? "HIT" : "HIT_FAILED" };
}
