import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../core/battle/targeting/index.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { areHostile, hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";

export interface Trait {
    readonly range: readonly TilePosition[];
    readonly scale: number;
}

export function closeRangeAttack(trait: Trait): Hooks {
    return Hooks.empty().set(damage.sourceFormula, {
        id: "spreadshooter/close-range",
        priority: 0,
        accepts(battle, { request }) {
            const source = request.source?.get(battle);
            const target = request.target.get(battle);

            return (
                request.nature !== "LOSS" &&
                source?.lifecycle === "ACTIVE" &&
                hasOccupancy(source) &&
                hasSide(source) &&
                target !== undefined &&
                hasSide(target) &&
                areHostile(source, target) &&
                inRange(source.position, fromTiles(trait.range, source.occupancy.direction))(target)
            );
        },
        invoke: (state, _context, value) => ({
            state,
            value: {
                ...value,
                attack: {
                    ...value.attack,
                    multiplier: value.attack.multiplier * trait.scale,
                },
            },
        }),
    });
}
