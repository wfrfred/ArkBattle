import type { State as BattleState } from "../../core/battle/index.js";
import * as targeting from "../../core/battle/targeting/index.js";
import { blockedUnits } from "../../core/battle/blocking/index.js";
import { topK } from "../../core/common/collection/order.js";
import { and } from "../../core/common/predicate.js";
import type { Ref } from "../../core/common/ref.js";
import type { TilePosition } from "../../core/geometry/coordinate.js";
import { fromTiles, type Range } from "../../core/geometry/range.js";
import type { Type as LayerType } from "../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../core/unit/capability/occupancy/index.js";
import {
    resolveRange,
    resolveRangeTiles,
    type Definition as RangeDefinition,
    type Range as UnitRange,
} from "../../core/unit/capability/range/index.js";
import { all as allUnits, ref, type Unit } from "../../core/unit/index.js";
import { hasRank, side, type Sided } from "../../core/unit/capability/classification/index.js";
import type { Blocker } from "../../core/unit/capability/blocking/index.js";
import { resolveTaunt, type Targetable } from "../../core/unit/capability/targetable/capability.js";
import { hasRoute, remainingDistance } from "../../core/unit/capability/route/index.js";
import { isPresent } from "../../core/unit/capability/presence/index.js";
import { canReceiveHp, living, type Vitality } from "../../core/unit/capability/vitality/index.js";

type Target = Unit & Targetable;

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
        if (target.definition.targetable.hatred === "ROUTE_DISTANCE") {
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

export const presentEnemy = and<Unit>(living, isPresent, side("ENEMY"), hasRank);

function meleeSources(
    battle: BattleState,
    self: Unit & Sided & Blocker,
    range: Range,
    layers: readonly LayerType[],
) {
    const eligible = targeting.damage(self)(battle);

    return {
        blocked: blockedUnits(battle, ref(self)).filter(eligible),
        inRange: () =>
            allUnits(battle)
                .filter(eligible)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(layers))
                .filter(targeting.inRange(self.position, range)),
    };
}

export function hasMelee(
    battle: BattleState,
    self: Unit & Sided & Blocker,
    range: Range,
    layers: readonly LayerType[] = ["GROUND"],
): boolean {
    const { blocked, inRange } = meleeSources(battle, self, range, layers);

    return blocked.concat(inRange).some(() => true);
}

export function melee(
    battle: BattleState,
    self: Unit & Sided & Blocker,
    range: Range,
    count: number,
    compare = hatred(battle),
    layers: readonly LayerType[] = ["GROUND"],
) {
    const { blocked, inRange } = meleeSources(battle, self, range, layers);

    return blocked
        .concat(() => topK(inRange(), count, compare))
        .distinct(ref)
        .take(count)
        .map(ref)
        .toArray();
}

export function retainPrimary<T extends Unit & Vitality>(
    battle: BattleState,
    selected: readonly Ref<T>[],
    primary: Ref<T>,
): readonly Ref<T>[] {
    return canReceiveHp(battle, primary) && !selected.includes(primary)
        ? [...selected.slice(0, -1), primary]
        : selected;
}

export interface BorrowableRange extends RangeDefinition {
    readonly borrowedTiles?: readonly TilePosition[];
}

export function borrowedRange(unit: Unit & UnitRange & Occupancy): Range {
    const range: BorrowableRange = unit.definition.range;
    if (range.borrowedTiles !== undefined) {
        return fromTiles(range.borrowedTiles, unit.occupancy.direction ?? "RIGHT");
    }

    return unit.occupancy.direction === null
        ? fromTiles(resolveRangeTiles(unit), "RIGHT")
        : resolveRange(unit);
}
