import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as increase from "../../../../core/battle/resource/hp/increase.js";
import { Hooks } from "../../../../core/hook.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";

export function resolveModule(trait: Blackboard) {
    if (trait.some((entry) => entry.key === "heal_scale")) {
        return { type: "X" as const, scale: value(trait, "heal_scale") };
    }
    if (trait.some((entry) => entry.key === "damage_scale")) {
        return { type: "Y" as const, scale: value(trait, "damage_scale") };
    }

    return null;
}

export function moduleHooks(module: ReturnType<typeof resolveModule>): Hooks {
    if (module === null) {
        return Hooks.empty();
    }

    if (module.type === "X") {
        return Hooks.empty().set(increase.receiving, {
            id: "crusher/healing-received",
            priority: 0,
            invoke: (battle, context, pending) => ({
                state: battle,
                value:
                    context.type === "HEALING" && pending.type === "NORMAL"
                        ? { ...pending, amount: pending.amount * module.scale }
                        : pending,
            }),
        });
    }

    return Hooks.empty().set(damage.sourceOutput, {
        id: "crusher/blocked-damage",
        priority: 0,
        accepts(battle, { request }) {
            const target = request.target.get(battle);

            return (
                request.nature !== "LOSS" &&
                target !== undefined &&
                blockable.hasBlockable(target) &&
                target.blockable.relation !== null
            );
        },
        invoke: (battle, _context, amount) => ({ state: battle, value: amount * module.scale }),
    });
}
