import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { blocker, blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { Hooks } from "../../../../core/hook.js";

export function physicalResistance(
    hooks: Hooks,
    id: string,
    protection: { readonly threshold: number; readonly reduction: number } | null,
): Hooks {
    if (protection === null) {
        return hooks;
    }

    return hooks.set(receiving, {
        id,
        priority: 0,
        accepts(state, context, pending) {
            const target = context.request.target.get(state);

            return (
                context.type === "DAMAGE" &&
                pending.type === "NORMAL" &&
                context.calculated.type === "PHYSICAL" &&
                context.request.nature !== "LOSS" &&
                target !== undefined &&
                hpRatio(target) > protection.threshold
            );
        },
        invoke: (state, _context, pending) => ({
            state,
            value: { ...pending, amount: pending.amount * (1 - protection.reduction) },
        }),
    });
}

export function blockedAttack(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "centurion/blocked-attack",
        priority: 0,
        accepts(state, { request }) {
            const target = request.target.get(state);

            return (
                request.nature !== "LOSS" &&
                target !== undefined &&
                ((blocker.hasBlocker(target) && target.blocker.relations.length > 0) ||
                    (blockable.hasBlockable(target) && target.blockable.relation !== null))
            );
        },
        invoke: (state, _context, value) => ({
            state,
            value: {
                ...value,
                attack: {
                    ...value.attack,
                    multiplier: value.attack.multiplier * scale,
                },
            },
        }),
    });
}
