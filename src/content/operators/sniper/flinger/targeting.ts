import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

function groundCandidates(battle: BattleState, source: Unit & Sided, ignoreCamouflage: boolean) {
    return all(battle)
        .filter(
            targeting.damage(
                source,
                ignoreCamouflage
                    ? (restriction) => restriction === camouflageRestriction
                    : undefined,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]));
}

export function selectTargets(battle: BattleState, source: Operator) {
    return topK(
        groundCandidates(battle, source, false).filter(
            targeting.inRange(
                source.position,
                fromTiles(source.range.tiles, source.occupancy.direction),
            ),
        ),
        1,
        hatred(battle),
    ).map(ref);
}

export function areaTargets(
    battle: BattleState,
    source: Unit & Sided,
    origin: WorldPosition,
    radius: number,
    ignoreCamouflage: boolean,
) {
    return groundCandidates(battle, source, ignoreCamouflage)
        .filter(targeting.inRange(origin, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref)
        .toArray();
}
