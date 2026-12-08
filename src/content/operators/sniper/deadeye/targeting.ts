import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain } from "../../../../core/common/collection/order.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { resolveDefense, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function candidates(battle: BattleState, self: Operator) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(self.position, fromTiles(self.range.tiles, self.occupancy.direction)),
        );
}

export function compare(battle: BattleState) {
    return chain(
        (a: Unit & Vitality, b: Unit & Vitality) =>
            resolveDefense(battle, a) - resolveDefense(battle, b),
        hatred(battle),
    );
}
