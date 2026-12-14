import type { State as BattleState } from "../../../core/battle/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { topK } from "../../../core/common/collection/order.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { all, ref, type Unit } from "../../../core/unit/index.js";
import { hatred } from "../../common/targeting.js";

export function selectBlocker(battle: BattleState, self: Unit & Sided & Blockable) {
    const target = self.blockable.relation?.blocker.get(battle);
    if (target === undefined) {
        return [];
    }

    const eligible = targeting.damage(self, () => true)(battle);

    return eligible(target) ? [ref(target)] : [];
}

export function selectGroundTarget(battle: BattleState, self: Unit & Sided, radius: number) {
    const candidates = all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));

    return topK(candidates, 1, hatred(battle)).map(ref);
}
