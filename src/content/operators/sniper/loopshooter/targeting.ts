import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function eligible(battle: BattleState, source: Unit & Sided) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function targets(battle: BattleState, self: Operator) {
    return topK(
        eligible(battle, self).filter(
            targeting.inRange(self.position, fromTiles(self.range.tiles, self.occupancy.direction)),
        ),
        1,
        hatred(battle),
    ).map(ref);
}
