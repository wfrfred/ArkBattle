import type { State as BattleState } from "../../../../core/battle/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { hatred, defaultRangeDamageCandidates } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function targets(battle: BattleState, unit: Operator) {
    const compare = hatred(battle);

    return topK(
        defaultRangeDamageCandidates(battle, unit, unit.range.tiles),
        1,
        (a, b) => Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") || compare(a, b),
    ).map(ref);
}
