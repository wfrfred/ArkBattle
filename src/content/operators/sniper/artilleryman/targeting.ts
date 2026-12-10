import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { hatred } from "../../../common/targeting.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer, type Layer } from "../../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";

export const NORMAL_SPLASH_RADIUS = 1;

export function blastTargets(
    battle: BattleState,
    selector: Unit & Sided,
    origin: WorldPosition,
    main: Ref<Unit & Vitality>,
    direct: boolean,
    radius: number,
) {
    const candidates = all(battle)
        .filter(
            targeting.damage(
                selector,
                (restriction) => restriction === camouflageRestriction,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(hasLayer)
        .filter(targeting.inRange(origin, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref)
        .filter((reference) => reference !== main)
        .toArray();

    return direct ? [main, ...candidates] : candidates;
}

type Shooter = Unit & Sided & Range & Occupancy;

export function attackCandidates(battle: BattleState, unit: Shooter) {
    return all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(unit.position, fromTiles(unit.range.tiles, unit.occupancy.direction)),
        );
}

export function selectTargets(battle: BattleState, unit: Shooter, preferAir: boolean) {
    const compare = hatred(battle);
    const compareAir = (a: Layer, b: Layer) =>
        Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR");

    return topK(
        attackCandidates(battle, unit),
        1,
        preferAir ? chain(compareAir, compare) : compare,
    ).map(ref);
}
