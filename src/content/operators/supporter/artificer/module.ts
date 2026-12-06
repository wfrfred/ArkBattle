import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { parseBlackboard } from "../../../../data/blackboard.js";
import { value } from "../../common/parameters/blackboard.js";
import type { ModuleStage } from "../../common/parameters/module.js";

interface DeviceSupply {
    readonly cost: number;
    readonly stockLimit: number;
}

export function deviceSupply(
    module: ModuleStage | null,
    tokenId: string,
    base: DeviceSupply,
): DeviceSupply {
    if (module === null) {
        return base;
    }

    const blackboard = parseBlackboard(
        module.tokenAttributeBlackboard[tokenId],
        "support device module attributes",
        { allowEmptyKeys: false, allowMissingValueStr: false },
    );
    const cost = base.cost + value(blackboard, "cost");
    const stockLimit = base.stockLimit + value(blackboard, "max_deck_stack_cnt");
    assertNonnegativeSafeInteger(cost, "support device module cost");
    assertPositiveSafeInteger(stockLimit, "support device module stock limit");

    return { cost, stockLimit };
}
