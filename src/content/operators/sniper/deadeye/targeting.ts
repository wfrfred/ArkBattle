import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain } from "../../../../core/common/collection/order.js";
import { resolveDefense, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function eligible(battle: BattleState, self: Operator) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function candidates(battle: BattleState, self: Operator) {
    return eligible(battle, self).filter(targeting.inRange(self.position, resolveRange(self)));
}

export function compare(battle: BattleState) {
    return chain(
        (a: Unit & Vitality, b: Unit & Vitality) =>
            resolveDefense(battle, a) - resolveDefense(battle, b),
        hatred(battle),
    );
}
