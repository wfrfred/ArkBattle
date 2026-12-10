import type { State as BattleState } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import type { Unit } from "../../../unit/unit.js";
import { hasEffectiveEffect } from "../rules.js";
import { coldForAlly } from "./for-ally.js";
import { coldForEnemy } from "./for-enemy.js";
import { frozenForAlly, frozenForEnemy } from "./frozen.js";

export function isCold(battle: BattleState, host: Ref<Unit>): boolean {
    return (
        hasEffectiveEffect(battle, host, coldForAlly) ||
        hasEffectiveEffect(battle, host, coldForEnemy)
    );
}

export function isFrozen(battle: BattleState, host: Ref<Unit>): boolean {
    return (
        hasEffectiveEffect(battle, host, frozenForAlly) ||
        hasEffectiveEffect(battle, host, frozenForEnemy)
    );
}
