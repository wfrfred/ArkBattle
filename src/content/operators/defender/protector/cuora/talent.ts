import { create as modifier } from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";

export function talent(amount: number): Hooks {
    if (amount === 0) {
        return Hooks.empty();
    }

    const defense = vitality.setContribution("defense", {
        id: "cuora/defense-specialization",
        group: null,
        value: [modifier({ multiplier: amount })],
    });

    return Hooks.empty().set(entered, {
        id: "cuora/defense",
        priority: 0,
        invoke: (battle, self) => ({
            state: vitality.hasVitality(self) ? update(battle, ref(self), defense) : battle,
            value: undefined,
        }),
    });
}
