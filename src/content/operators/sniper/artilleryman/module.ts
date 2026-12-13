import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { blockable, blocker } from "../../../../core/unit/capability/blocking/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasOffense,
    setPenetrationContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";

export function fixedDefensePenetration(fixed: number): Hooks {
    if (fixed === 0) {
        return Hooks.empty();
    }

    const id = "artilleryman/fixed-defense-penetration";
    const change = setPenetrationContribution("PHYSICAL", "fixed", {
        id,
        group: null,
        value: [modifier({ addition: fixed })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, host) => ({
            state: hasOffense(host) ? update(battle, ref(host), change) : battle,
            value: undefined,
        }),
    });
}

export function blockedScale(target: Unit, scale: number) {
    return (blockable.hasBlockable(target) && target.blockable.relation !== null) ||
        (blocker.hasBlocker(target) && target.blocker.relations.length > 0)
        ? scale
        : 1;
}

export function blockedAttack(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "artilleryman/blocked-attack",
        priority: 0,
        accepts: (_battle, { request }) => request.nature !== "LOSS",
        invoke(battle, { request }, current) {
            const multiplier =
                current.attack.multiplier * blockedScale(request.target.get(battle)!, scale);

            return {
                state: battle,
                value: { ...current, attack: { ...current.attack, multiplier } },
            };
        },
    });
}
