import type { State as BattleState } from "../../../../core/battle/index.js";
import { blockedUnits } from "../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { all, ref } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function targets(
    battle: BattleState,
    source: Operator,
    count: number,
    compare = hatred(battle),
) {
    const eligible = targeting.damage(source)(battle);
    const inRange = all(battle)
        .filter(eligible)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(
                source.position,
                fromTiles(source.range.tiles, source.occupancy.direction),
            ),
        );

    return blockedUnits(battle, ref(source))
        .filter(eligible)
        .concat(() => topK(inRange, count, compare))
        .distinct(ref)
        .take(count)
        .map(ref)
        .toArray();
}
