import { dp } from "../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Activation } from "../../../../../core/unit/capability/skill/index.js";

export function periodicIncome(
    battle: BattleState,
    active: Activation,
    intervalTicks: number,
    amount: number,
) {
    const elapsed = battle.tick - active.startedAtTick;

    return elapsed > 0 &&
        Math.floor(elapsed / intervalTicks) > Math.floor((elapsed - 1) / intervalTicks)
        ? dp.modify(battle, amount)
        : battle;
}
