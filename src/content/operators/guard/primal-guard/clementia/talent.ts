import { relations } from "../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { chance } from "../../../../../core/battle/rng.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { Hooks } from "../../../../../core/hook.js";
import { filterTag } from "../../../../../core/unit/capability/classification/index.js";
import { hasDirection } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveDefense } from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";

export function dice(talent: Parameters["dice"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "clementia/dice",
        priority: 0,
        accepts: (_battle, { request }) =>
            request.nature !== "LOSS" && request.parameters.type === "PHYSICAL",
        invoke(battle, { request }, value) {
            const target = request.target.get(battle)!;
            const reduced =
                resolveDefense(battle, target) < target.definition.vitality.defense.default;
            const rolled = chance(battle, reduced ? talent.reduced : talent.normal);

            return {
                state: rolled.state,
                value: rolled.value
                    ? {
                          ...value,
                          attack: {
                              ...value.attack,
                              multiplier: value.attack.multiplier * talent.scale,
                          },
                      }
                    : value,
            };
        },
    });
}

export function resistance(talent: Parameters["resistance"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const seamonster = filterTag("seamonster");

    return Hooks.empty().set(receiving, {
        id: "clementia/resistance",
        priority: 0,
        invoke(battle, context, value) {
            if (
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                value.type !== "NORMAL" ||
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS")
            ) {
                return { state: battle, value };
            }

            const { target, source } = context.request;
            const self = target.get(battle)!;
            const attacker = source?.get(battle);
            if (attacker === undefined) {
                return { state: battle, value };
            }

            const front =
                hasDirection(self) &&
                Vec2.dot(
                    Vec2.sub(World.toTile(attacker.position), self.occupancy.tile),
                    Direction.vector(self.occupancy.direction),
                ) >= 0;
            if (!front && !relations(battle, target).some((pair) => pair.blocked === source)) {
                return { state: battle, value };
            }

            const ratio = seamonster(attacker) ? talent.seamonster : talent.normal;

            return { state: battle, value: { ...value, amount: value.amount * (1 - ratio) } };
        },
    });
}
