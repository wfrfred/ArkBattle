import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { all, entered, ref, update } from "../../../../../core/unit/index.js";
import { presentEnemy } from "../../../../common/targeting.js";
import { isInBurst } from "../trait.js";

export function talentHooks(attack: number | null): Hooks {
    if (attack === null) {
        return Hooks.empty();
    }

    const bonus = [modifier({ multiplier: attack })];
    const contribution = setAttackContribution({
        id: "diamante/burst-in-range",
        group: null,
        value: (battle, self) =>
            hasRange(self) &&
            hasOccupancy(self) &&
            all(battle)
                .filter(presentEnemy)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        self.position,
                        fromTiles(self.range.tiles, self.occupancy.direction),
                    ),
                )
                .some((target) => isInBurst(target, "NECROSIS"))
                ? bonus
                : [],
    });

    return Hooks.empty().set(entered, {
        id: "diamante/burst-in-range",
        priority: 0,
        invoke: (battle, unit) => ({
            state: hasOffense(unit) ? update(battle, ref(unit), contribution) : battle,
            value: undefined,
        }),
    });
}
