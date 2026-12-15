import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveRange, hasRange } from "../../../../core/unit/capability/range/index.js";
import { all, tick, update, ref } from "../../../../core/unit/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";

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
                !hasSide(unit) ||
                !hasLayer(unit) ||
                !hasRange(unit) ||
                !hasOccupancy(unit) ||
                !actions.hasAction(unit) ||
                unit.occupancy.direction === null
            ) {
                return { state: battle, value: undefined };
            }

            const enabled = all(battle)
                .filter(targeting.damage(unit, () => true)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(unit.position, resolveRange(unit)))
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

export function airAttack(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "marksman/air-attack",
        priority: 0,
        accepts(battle, { request }) {
            const target = request.target.get(battle);

            return target !== undefined && targeting.inLayers(["AIR"])(target);
        },
        invoke: (battle, _context, parameters) => ({
            state: battle,
            value: {
                ...parameters,
                attack: {
                    ...parameters.attack,
                    multiplier: parameters.attack.multiplier * scale,
                },
            },
        }),
    });
}
