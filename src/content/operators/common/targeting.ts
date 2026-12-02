import * as targeting from "../../../core/battle/targeting/index.js";
import { ref as unitRef, type Unit } from "../../../core/unit/index.js";
import { hasTargetable } from "../../../core/unit/capability/targetable/capability.js";
import type { Classification } from "../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import type { Blocker } from "../../../core/unit/capability/blocking/index.js";
import { fromTiles } from "../../../core/geometry/range.js";
import type { TilePosition } from "../../../core/geometry/coordinate.js";
import { topK } from "../../../core/common/collection/order.js";
import { create as createQuery } from "../../../core/common/query.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import { hatred, rangeDamageCandidates } from "../../common/targeting.js";

export function blockedMeleeCandidates(battle: BattleState, self: Unit & Classification & Blocker) {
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

export function hasNormalMeleeTarget(
    battle: BattleState,
    self: Unit & Classification & Occupancy & Blocker,
    range: readonly TilePosition[],
): boolean {
    return (
        blockedMeleeCandidates(battle, self).some(() => true) ||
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
    const blocked = blockedMeleeCandidates(battle, self).take(count).toArray();
    if (blocked.length === count) {
        return blocked.map(unitRef);
    }

    const selected = new Set(blocked.map((target) => target.ref));
    const additional = topK(
        groundDefaultRangeCandidates(battle, self, range).filter(
            (target) => !selected.has(target.ref),
        ),
        count - blocked.length,
        compare,
    );

    return [...blocked.map(unitRef), ...additional.map(unitRef)];
}
