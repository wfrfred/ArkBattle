import * as targeting from "../../core/battle/targeting/index.js";
import { ref as unitRef, type Unit } from "../../core/unit/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../core/unit/capability/vitality/index.js";
import type { Classification } from "../../core/unit/capability/classification/index.js";
import { hasLayer, type Layer } from "../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../core/unit/capability/occupancy/index.js";
import type { Blocker } from "../../core/unit/capability/blocking/index.js";
import { fromTiles } from "../../core/geometry/range.js";
import type { TilePosition } from "../../core/geometry/coordinate.js";
import { topK } from "../../core/common/collection/order.js";
import { create as createQuery } from "../../core/common/query.js";
import type { State as BattleState } from "../../core/battle/index.js";
import { rangeDamageCandidates } from "../common/targeting.js";

export const inDefaultCategory = targeting.inCategories(["DEFAULT"]);

type Target = Unit & Targetable & Vitality & Classification & Layer;

export function groundTarget(battle: BattleState, self: Unit & Classification) {
    const eligible = targeting.damage(self)(battle);

    return (target: Unit): target is Target =>
        hasTargetable(target) &&
        eligible(target) &&
        hasLayer(target) &&
        target.layer.type === "GROUND";
}

export function inAttackRange(self: Unit & Occupancy, range: readonly TilePosition[]) {
    const { direction } = self.occupancy;

    return direction === null
        ? () => false
        : targeting.inRange(self.position, fromTiles(range, direction));
}

function blockedMeleeCandidates(battle: BattleState, self: Unit & Classification & Blocker) {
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

function normalMeleeRangeCandidates(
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

export function hasNormalMeleeTarget(
    battle: BattleState,
    self: Unit & Classification & Occupancy & Blocker,
    range: readonly TilePosition[],
): boolean {
    return (
        blockedMeleeCandidates(battle, self).some(() => true) ||
        normalMeleeRangeCandidates(battle, self, range).some(() => true)
    );
}

export function selectNormalMeleeTarget(
    battle: BattleState,
    self: Unit & Classification & Occupancy & Blocker,
    range: readonly TilePosition[],
    count: number,
) {
    const blocked = blockedMeleeCandidates(battle, self).take(count).toArray();
    if (blocked.length === count) {
        return blocked.map(unitRef);
    }

    const selected = new Set(blocked.map((target) => target.ref));
    const additional = topK(
        normalMeleeRangeCandidates(battle, self, range).filter(
            (target) => !selected.has(target.ref),
        ),
        count - blocked.length,
        targeting.distance(self.position),
    );

    return [...blocked.map(unitRef), ...additional.map(unitRef)];
}
