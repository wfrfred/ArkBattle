import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { parseBlackboard, value } from "../../../../data/blackboard.js";
import type { ModuleStage } from "../../common/parameters/module.js";

interface DeviceSupply {
    readonly cost: number;
    readonly stockLimit: number;
    readonly redeployTime: number;
}

export function deviceSupply(
    module: ModuleStage | null,
    tokenId: string,
    base: DeviceSupply,
): DeviceSupply {
    assertPositiveSafeInteger(base.stockLimit, "support device stock limit");

    if (module === null) {
        return base;
    }

    const blackboard = parseBlackboard(
        module.tokenAttributeBlackboard[tokenId],
        "support device module attributes",
        { allowEmptyKeys: false, allowMissingValueStr: false },
    );
    if (blackboard.some((entry) => entry.key === "respawn_time")) {
        const redeployTime = base.redeployTime + value(blackboard, "respawn_time");
        assertNonnegativeSafeInteger(redeployTime, "support device module cooldown");

        return { ...base, redeployTime };
    }

    const cost = base.cost + value(blackboard, "cost");
    const stockLimit = base.stockLimit + value(blackboard, "max_deck_stack_cnt");
    assertNonnegativeSafeInteger(cost, "support device module cost");
    assertPositiveSafeInteger(stockLimit, "support device module stock limit");

    return { cost, stockLimit, redeployTime: base.redeployTime };
}
