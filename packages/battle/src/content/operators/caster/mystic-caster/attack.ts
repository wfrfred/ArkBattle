import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { all } from "../../../../core/unit/index.js";
import type { SingleAttackTiming } from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";

export function candidates(battle: BattleState, unit: Operator) {
    return all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(unit.position, resolveRange(unit)));
}

export function timing(durationTicks: number, offsetTicks: number): SingleAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}
