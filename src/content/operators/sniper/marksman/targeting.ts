import type { State as BattleState } from "../../../../core/battle/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { hatred, rangeDamageCandidates } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function candidates(battle: BattleState, unit: Operator) {
    return rangeDamageCandidates(battle, unit, {
        origin: unit.position,
        range:
            unit.occupancy.direction === null
                ? []
                : fromTiles(unit.range.tiles, unit.occupancy.direction),
        layers: ["AIR", "GROUND"],
        categories: ["DEFAULT"],
    });
}

export function targets(battle: BattleState, unit: Operator) {
    const compare = hatred(battle);

    return topK(
        candidates(battle, unit),
        1,
        (a, b) => Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") || compare(a, b),
    ).map(ref);
}
