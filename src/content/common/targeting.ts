import type { State as BattleState } from "../../core/battle/index.js";
import * as targeting from "../../core/battle/targeting/index.js";
import { topK } from "../../core/common/collection/order.js";
import { create as createQuery } from "../../core/common/query.js";
import type { Ref } from "../../core/common/ref.js";
import { World, type TilePosition, type WorldPosition } from "../../core/geometry/coordinate.js";
import { fromTiles, type Range } from "../../core/geometry/range.js";
import { all as allUnits, ref, type Unit } from "../../core/unit/index.js";
import {
    hasClassification,
    hasGroupTag,
    isType,
    type Classification,
} from "../../core/unit/capability/classification/index.js";
import type { Blocker } from "../../core/unit/capability/blocking/index.js";
import { hasLayer, type Type as LayerType } from "../../core/unit/capability/layer/index.js";
import {
    hasTargetable,
    resolveTaunt,
    type Category,
    type Targetable,
} from "../../core/unit/capability/targetable/capability.js";
import { hasRoute, remainingDistance } from "../../core/unit/capability/route/index.js";
import type { Occupancy } from "../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../core/unit/capability/presence/index.js";
import { hpRatio, living } from "../../core/unit/capability/vitality/index.js";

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
    const candidates = allUnits(battle)
        .filter(living)
        .filter(isPresent)
        .filter(hasClassification)
        .filter((unit) => isType(unit, "ENEMY") && unit.definition.classification.side === "ENEMY");

    return direction === null
        ? candidates.take(0)
        : candidates.filter(targeting.inTiles(World.toTile(source.position), range, direction));
}

export function blockedDamageCandidates(
    battle: BattleState,
    self: Unit & Classification & Blocker,
) {
    const eligible = targeting.damage(self)(battle);

    return createQuery(function* () {
        for (const relation of self.blocker.relations) {
            const target = relation.blocked.get(battle);
            if (target !== undefined && hasTargetable(target) && eligible(target)) {
                yield target;
            }
        }
    });
}

export function groundDefaultRangeCandidates(
    battle: BattleState,
    self: Unit & Classification & Occupancy,
    range: readonly TilePosition[],
) {
    const { direction } = self.occupancy;

    return rangeDamageCandidates(battle, self, {
        origin: self.position,
        range: direction === null ? [] : fromTiles(range, direction),
        layers: ["GROUND"],
        categories: ["DEFAULT"],
    });
}

export function defaultRangeDamageCandidates(
    battle: BattleState,
    self: Unit & Classification & Occupancy,
    range: readonly TilePosition[],
) {
    const { direction } = self.occupancy;

    return rangeDamageCandidates(battle, self, {
        origin: self.position,
        range: direction === null ? [] : fromTiles(range, direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export function selectNormalHealTargets(
    battle: BattleState,
    self: Unit & Classification & Occupancy,
    range: readonly TilePosition[],
) {
    const { direction } = self.occupancy;
    const candidates = allUnits(battle)
        .filter(hasTargetable)
        .filter(targeting.healing(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(hasLayer)
        .filter(
            targeting.inRange(self.position, direction === null ? [] : fromTiles(range, direction)),
        );

    const compare = hatred(battle);

    return topK(candidates, 1, (a, b) => hpRatio(a) - hpRatio(b) || compare(a, b)).map(ref);
}

export function hasNormalMeleeTarget(
    battle: BattleState,
    self: Unit & Classification & Occupancy & Blocker,
    range: readonly TilePosition[],
): boolean {
    return (
        blockedDamageCandidates(battle, self).some(() => true) ||
        groundDefaultRangeCandidates(battle, self, range).some(() => true)
    );
}

export function selectNormalMeleeTargets(
    battle: BattleState,
    self: Unit & Classification & Occupancy & Blocker,
    range: readonly TilePosition[],
    count: number,
    compare = hatred(battle),
) {
    const blocked = blockedDamageCandidates(battle, self).take(count).toArray();
    if (blocked.length === count) {
        return blocked.map(ref);
    }

    const selected = new Set(blocked.map((target) => target.ref));
    const additional = topK(
        groundDefaultRangeCandidates(battle, self, range).filter(
            (target) => !selected.has(target.ref),
        ),
        count - blocked.length,
        compare,
    );

    return [...blocked.map(ref), ...additional.map(ref)];
}

export function alliedGroup(unit: Unit, tag: string): boolean {
    return (
        hasClassification(unit) &&
        unit.definition.classification.type === "OPERATOR" &&
        unit.definition.classification.side === "ALLY" &&
        hasGroupTag(unit, tag)
    );
}
