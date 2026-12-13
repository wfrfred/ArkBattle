import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Type as Layer } from "../../../../core/unit/capability/layer/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

function candidates(
    battle: BattleState,
    source: Unit & Sided,
    ignoreCamouflage: boolean,
    layers: readonly Layer[],
) {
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
        .filter(targeting.inLayers(layers));
}

export function selectTargets(battle: BattleState, source: Operator) {
    return topK(
        candidates(battle, source, false, ["GROUND"]).filter(
            targeting.inRange(source.position, resolveRange(source)),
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
    layers: readonly Layer[] = ["GROUND"],
) {
    return candidates(battle, source, ignoreCamouflage, layers)
        .filter(targeting.inRange(origin, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref)
        .toArray();
}
