import { dp } from "../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { deploymentOf } from "../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../core/unit/index.js";

export function recoverDp(battle: BattleState, host: Ref<Unit>, amount: number): BattleState {
    const unit = host.get(battle);
    if (!unit) {
        return battle;
    }

    const deployment = deploymentOf(unit);

    return deployment === null ? battle : dp.modify(battle, deployment, amount);
}
