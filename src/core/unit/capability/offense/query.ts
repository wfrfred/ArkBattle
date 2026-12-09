import type { State as BattleState } from "../../../battle/state.js";
import type { Unit } from "../../unit.js";
import * as attribute from "../../attribute.js";
import { hitRateDefinition, hitRateKey, type Offense, type HitRateType } from "./capability.js";

export function resolveAttack(battle: BattleState, self: Unit & Offense): number {
    return attribute.resolve(self.definition.offense.attack, self.offense.attack, battle, self);
}

export function resolveHitRate(
    battle: BattleState,
    self: Unit & Offense,
    type: HitRateType,
): number {
    return attribute.resolve(hitRateDefinition, self.offense[hitRateKey(type)], battle, self);
}
