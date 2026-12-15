import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRange } from "../../../../core/unit/capability/range/index.js";
import { hasSkill, setSpContribution } from "../../../../core/unit/capability/skill/index.js";
import { all, entered, ref, update } from "../../../../core/unit/index.js";
import { isInBurst } from "./trait.js";

export function burstDamage(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceOutput, {
        id: "primal-caster/burst-damage",
        priority: 0,
        invoke(battle, { request }, amount) {
            const target = request.target.get(battle);

            return {
                state: battle,
                value:
                    request.nature !== "LOSS" && target !== undefined && isInBurst(target)
                        ? amount * scale
                        : amount,
            };
        },
    });
}

export function burstSpRecovery(rate: number): Hooks {
    if (rate === 0) {
        return Hooks.empty();
    }

    const id = "primal-caster/burst-sp-recovery";
    const bonus = [modifier({ addition: rate })];
    const recovery = setSpContribution("recoverySpeed", {
        id,
        group: null,
        value: (battle, self) =>
            hasSide(self) &&
            hasOccupancy(self) &&
            hasRange(self) &&
            all(battle)
                .filter(targeting.damage(self)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(self.position, resolveRange(self)))
                .some((target) => isInBurst(target))
                ? bonus
                : [],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: hasSkill(self) ? update(battle, ref(self), recovery) : battle,
            value: undefined,
        }),
    });
}
