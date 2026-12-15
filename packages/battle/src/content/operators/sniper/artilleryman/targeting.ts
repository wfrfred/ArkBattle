import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { hatred } from "../../../common/targeting.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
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
    const candidates = blastArea(battle, selector, origin, radius).filter(
        (reference) => reference !== main,
    );

    return direct ? [main, ...candidates] : candidates;
}

export function blastArea(
    battle: BattleState,
    selector: Unit & Sided,
    origin: WorldPosition,
    radius: number,
) {
    return all(battle)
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
        .toArray();
}

type Shooter = Unit & Sided & Range & Occupancy;

export function attackCandidates(battle: BattleState, unit: Shooter) {
    return all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(unit.position, resolveRange(unit)));
}

export function selectTargets(battle: BattleState, unit: Shooter) {
    return topK(attackCandidates(battle, unit), 1, hatred(battle)).map(ref);
}
