import type { State as BattleState } from "../../../../core/battle/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import type { Layer } from "../../../../core/unit/capability/layer/index.js";
import { all } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function targets(battle: BattleState, unit: Operator, count: number) {
    const compare = chain(
        (a: Layer, b: Layer) => Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR"),
        hatred(battle),
    );

    return topK(
        all(battle)
            .filter(targeting.damage(unit)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    unit.position,
                    fromTiles(unit.range.tiles, unit.occupancy.direction),
                ),
            ),
        count,
        compare,
    ).map(ref);
}
