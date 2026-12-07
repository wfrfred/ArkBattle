import type { State as BattleState } from "../../../../core/battle/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import type { Classification } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../core/geometry/range.js";

type Host = Unit & Classification & Occupancy & Range;

export function candidates(battle: BattleState, source: Host) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(
            targeting.inRange(
                source.position,
                fromTiles(source.range.tiles, source.occupancy.direction),
            ),
        );
}

export function targets(battle: BattleState, source: Host) {
    return sort(candidates(battle, source), (a, b) => a.ref.id - b.ref.id).map(ref);
}
