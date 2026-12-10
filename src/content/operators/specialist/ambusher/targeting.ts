import type { State as BattleState } from "../../../../core/battle/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";

type Host = Unit & Sided & Occupancy & Range;

export function candidates(battle: BattleState, source: Host) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

export function targets(battle: BattleState, source: Host) {
    return sort(candidates(battle, source), (a, b) => a.ref.id - b.ref.id).map(ref);
}
