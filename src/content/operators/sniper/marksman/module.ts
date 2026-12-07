import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../core/unit/capability/range/index.js";
import { all, tick, update, ref } from "../../../../core/unit/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../core/geometry/range.js";

export function groundSpeed(speed: number): Hooks {
    if (speed === 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(tick, {
        id: "marksman/ground-speed",
        priority: 0,
        invoke(battle, previous) {
            const unit = ref(previous).get(battle)!;
            if (
                !hasClassification(unit) ||
                !hasLayer(unit) ||
                !hasRange(unit) ||
                !hasOccupancy(unit) ||
                !actions.hasAction(unit) ||
                unit.occupancy.direction === null
            ) {
                return { state: battle, value: undefined };
            }

            const enabled = all(battle)
                .filter(targeting.damage(unit)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(
                        unit.position,
                        fromTiles(unit.range.tiles, unit.occupancy.direction),
                    ),
                )
                .some(() => true);
            const id = "marksman/ground-speed";
            const present = unit.action.speed.contributions.some((entry) => entry.id === id);

            return {
                state:
                    present === enabled
                        ? battle
                        : update(
                              battle,
                              ref(unit),
                              enabled
                                  ? actions.setSpeedContribution({
                                        id,
                                        group: null,
                                        value: [modifier({ addition: speed })],
                                    })
                                  : actions.removeSpeedContribution(id),
                          ),
                value: undefined,
            };
        },
    });
}
