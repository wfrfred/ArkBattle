import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../core/hook.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { lowHpHealing } from "../../common/low-hp-healing.js";

export function resolveModule(trait: Blackboard, comparison: "LT" | "LE") {
    if (trait.some(({ key }) => key === "heal_scale")) {
        return {
            type: "X" as const,
            threshold: value(trait, "hp_ratio"),
            scale: value(trait, "heal_scale"),
            comparison,
        };
    }

    return trait.some(({ key }) => key === "damage_resistance")
        ? { type: "Y" as const, resistance: value(trait, "damage_resistance") }
        : null;
}

export function moduleHooks(module: ReturnType<typeof resolveModule>): Hooks {
    if (module === null) {
        return Hooks.empty();
    }

    if (module.type === "X") {
        return lowHpHealing("guardian/low-hp-healing", module);
    }

    return Hooks.empty().set(receiving, {
        id: "guardian/damage-resistance",
        priority: 0,
        accepts: (_battle, context) =>
            context.type === "DAMAGE" && context.request.nature !== "LOSS",
        invoke: (battle, _context, pending) => ({
            state: battle,
            value:
                pending.type === "NORMAL"
                    ? { ...pending, amount: pending.amount * (1 - module.resistance) }
                    : pending,
        }),
    });
}
