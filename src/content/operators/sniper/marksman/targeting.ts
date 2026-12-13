import type { State as BattleState } from "../../../../core/battle/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { resolveType, type Layer } from "../../../../core/unit/capability/layer/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { all } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

function candidates(battle: BattleState, unit: Operator) {
    return all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(unit.position, resolveRange(unit)));
}

export function hasTarget(battle: BattleState, unit: Operator): boolean {
    return candidates(battle, unit).some(() => true);
}

export function targets(battle: BattleState, unit: Operator, count: number) {
    const compare = chain(
        (a: Layer, b: Layer) => Number(resolveType(b) === "AIR") - Number(resolveType(a) === "AIR"),
        hatred(battle),
    );

    return topK(candidates(battle, unit), count, compare).map(ref);
}
