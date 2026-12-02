import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { all } from "../../../../core/unit/index.js";
import { hatred, rangeDamageCandidates } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

function range(source: Operator) {
    return source.occupancy.direction === null
        ? []
        : fromTiles(source.range.tiles, source.occupancy.direction);
}
export function damageCandidates(battle: BattleState, source: Operator) {
    return rangeDamageCandidates(battle, source, {
        origin: source.position,
        range: range(source),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export function damageTargets(battle: BattleState, source: Operator) {
    return topK(damageCandidates(battle, source), 1, hatred(battle)).map(ref);
}
export function healTargets(battle: BattleState, source: Operator) {
    const candidates = all(battle)
        .filter(hasTargetable)
        .filter(targeting.healing(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(hasLayer)
        .filter(targeting.inRange(source.position, range(source)));

    const compare = hatred(battle);

    return topK(candidates, 1, (a, b) => hpRatio(a) - hpRatio(b) || compare(a, b)).map(ref);
}
