import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";

export function targets(battle: BattleState, self: Unit & Sided & Range & Occupancy) {
    return topK(
        all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    self.position,
                    fromTiles(self.range.tiles, self.occupancy.direction),
                ),
            ),
        1,
        hatred(battle),
    ).map(ref);
}
