import type { State as BattleState } from "../../core/battle/index.js";
import * as targeting from "../../core/battle/targeting/index.js";
import type { Ref } from "../../core/common/ref.js";
import { Vec2 } from "../../core/common/vector.js";
import {
    Tile,
    World,
    type TilePosition,
    type WorldPosition,
} from "../../core/geometry/coordinate.js";
import type { Range } from "../../core/geometry/range.js";
import { all as allUnits, ref, type Unit } from "../../core/unit/index.js";
import {
    hasClassification,
    type Classification,
} from "../../core/unit/capability/classification/index.js";
import { hasLayer, type Type as LayerType } from "../../core/unit/capability/layer/index.js";
import {
    hasTargetable,
    resolveTaunt,
    type Category,
    type Targetable,
} from "../../core/unit/capability/targetable/capability.js";
import { hasRoute, remainingDistance } from "../../core/unit/capability/route/index.js";
import type { Occupancy } from "../../core/unit/capability/occupancy/index.js";
import { hasVitality, isAlive } from "../../core/unit/capability/vitality/index.js";

type Target = Unit & Targetable & Classification;

const HATRED_GAP = Math.fround(0.1);
const LARGE_WEIGHT = 1_000_000;

function compareWeights(left: number, right: number): number {
    const leftMagnitude = Math.abs(left);
    const rightMagnitude = Math.abs(right);
    if (leftMagnitude < LARGE_WEIGHT && rightMagnitude < LARGE_WEIGHT) {
        return Math.floor(left / HATRED_GAP) - Math.floor(right / HATRED_GAP);
    }
    if (leftMagnitude > LARGE_WEIGHT && rightMagnitude > LARGE_WEIGHT) {
        const leftInteger = Math.floor(left);
        const rightInteger = Math.floor(right);

        return (
            leftInteger - rightInteger ||
            Math.floor((left - leftInteger) / HATRED_GAP) -
                Math.floor((right - rightInteger) / HATRED_GAP)
        );
    }

    return left - right;
}

export function hatred(battle: BattleState): (left: Target, right: Target) => number {
    const weights = new Map<Ref<Unit>, number>();

    function weight(target: Target): number {
        const reference = ref(target);
        const cached = weights.get(reference);
        if (cached !== undefined) {
            return cached;
        }

        const taunt = resolveTaunt(battle, target);
        let value: number;
        if (target.definition.classification.type === "ENEMY") {
            const distance = hasRoute(target) ? (remainingDistance(battle, target) ?? 0) : 0;
            const distanceWeight = Math.max(-1e8, Math.min(1e8, -Math.fround(distance)));
            value = -(Math.fround(1e8 * taunt) + distanceWeight);
        } else {
            // UID represents creation order without retaining a separate creation clock.
            value = -(3e8 * taunt + Math.max(0, Math.min(3e8, target.ref.id)));
        }

        weights.set(reference, value);

        return value;
    }

    return (left, right) =>
        compareWeights(weight(left), weight(right)) || left.ref.id - right.ref.id;
}

export function rangeDamageCandidates(
    battle: BattleState,
    source: Unit & Classification,
    options: {
        readonly origin: WorldPosition;
        readonly range: Range;
        readonly layers: readonly LayerType[];
        readonly categories: readonly Category[];
    },
) {
    return allUnits(battle)
        .filter(hasTargetable)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(options.categories))
        .filter(hasLayer)
        .filter((target) => options.layers.includes(target.layer.type))
        .filter(targeting.inRange(options.origin, options.range));
}

export function enemiesInTileRange(
    battle: BattleState,
    source: Unit & Occupancy,
    range: readonly TilePosition[],
) {
    const direction = source.occupancy.direction;
    const tiles =
        direction === null
            ? []
            : range.map((tile) =>
                  Vec2.add(World.toTile(source.position), Tile.rotate(tile, direction)),
              );

    return allUnits(battle).filter(
        (unit) =>
            unit.lifecycle === "ACTIVE" &&
            hasClassification(unit) &&
            unit.definition.classification.type === "ENEMY" &&
            unit.definition.classification.side === "ENEMY" &&
            hasVitality(unit) &&
            isAlive(unit) &&
            tiles.some((tile) => Vec2.equal(tile, World.toTile(unit.position))),
    );
}

// The input is already ordered by the primary comparison. Each matching item
// swaps into the prefix; nonmatching items need not retain their relative order.
// The caller owns any subsequent taunt ordering and limit.
export function prioritize<T>(ordered: Iterable<T>, matches: (target: T) => boolean): readonly T[] {
    const result = [...ordered];
    let prefix = 0;

    for (let index = 0; index < result.length; index++) {
        if (matches(result[index]!)) {
            [result[prefix], result[index]] = [result[index]!, result[prefix]!];
            prefix++;
        }
    }

    return result;
}
