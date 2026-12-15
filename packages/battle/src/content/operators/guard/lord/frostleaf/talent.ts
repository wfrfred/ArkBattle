import type { Result, State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export interface Talent {
    readonly roll: (battle: BattleState) => Result<boolean>;
    readonly apply: (
        battle: BattleState,
        source: Ref<Unit> | null,
        target: Ref<Unit & Vitality>,
    ) => BattleState;
}

export function createTalent(cold: Parameters["cold"]): Talent {
    if (cold === null) {
        return {
            roll: (battle: BattleState) => ({ state: battle, value: false }),
            apply: (battle) => battle,
        };
    }

    return {
        roll: (battle: BattleState) => rng.chance(battle, cold.chance),
        apply: (battle: BattleState, source: Ref<Unit> | null, target: Ref<Unit & Vitality>) =>
            applyColdForEnemy(battle, target, source, cold.durationTicks),
    };
}
