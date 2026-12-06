import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Modifier } from "../../../../../core/common/modifier.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../../core/geometry/range.js";
import {
    hasClassification,
    type Classification,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasDirection, hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasTargetable,
    allowsRestrictions,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { defenseAura } from "../../../common/defense-aura.js";

export function protectionAura(
    id: string,
    tiles: readonly TilePosition[],
    modifier: Modifier,
    accepts: (target: Unit & Classification) => boolean,
) {
    function eligible(
        battle: BattleState,
        source: Unit,
        target: Unit & vitality.Vitality,
    ): boolean {
        if (
            source.lifecycle !== "ACTIVE" ||
            !isPresent(source) ||
            !vitality.living(target) ||
            !isPresent(target) ||
            source.ref === target.ref ||
            !hasClassification(target) ||
            target.definition.classification.side !== "ALLY" ||
            !accepts(target) ||
            !hasTargetable(target) ||
            target.targetable.category !== "DEFAULT" ||
            !hasDirection(source)
        ) {
            return false;
        }

        const tile = hasOccupancy(target) ? target.occupancy.tile : World.toTile(target.position);

        return (
            containsTile(source.occupancy.tile, tiles, source.occupancy.direction)(tile) &&
            allowsRestrictions(battle, source)(target)
        );
    }

    return defenseAura(id, `${id}/recipient`, null, [modifier], eligible);
}
