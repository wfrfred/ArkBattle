import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasOffense,
    setPenetrationContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";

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
