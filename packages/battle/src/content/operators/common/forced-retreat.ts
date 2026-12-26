import { dp } from "../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { deploymentOf } from "../../../core/unit/capability/classification/index.js";
import { resolveRefund, type Deployable } from "../../../core/unit/capability/deployable/index.js";
import { remove, type Unit } from "../../../core/unit/index.js";

export function forceRetreat(battle: BattleState, host: Ref<Unit & Deployable>): BattleState {
    const current = host.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const deployment = deploymentOf(current);
    const amount = resolveRefund(current);
    if (deployment !== null && amount !== null) {
        battle = dp.modify(battle, deployment, amount);
    }

    return remove(battle, host, { reason: "RETREAT" });
}
