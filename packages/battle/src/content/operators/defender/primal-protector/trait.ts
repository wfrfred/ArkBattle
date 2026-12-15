import { sourceOutput } from "../../../../core/battle/resource/ep/damage/index.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";

export function blockedElementalDamage(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceOutput, {
        id: "primal-protector/blocked-elemental-damage",
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = request.source?.get(battle);

            return {
                state: battle,
                value:
                    source !== undefined &&
                    blocker.hasBlocker(source) &&
                    source.blocker.relations.length > 0
                        ? amount * scale
                        : amount,
            };
        },
    });
}
