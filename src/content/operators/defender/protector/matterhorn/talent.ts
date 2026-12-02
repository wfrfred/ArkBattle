import { create as modifier } from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";

export function talent(amount: number): Hooks {
    if (amount === 0) {
        return Hooks.empty();
    }

    const resistance = vitality.setContribution("resistance", {
        id: "matterhorn/snowfield-guardian",
        group: null,
        value: [modifier({ addition: amount })],
    });

    return Hooks.empty().set(entered, {
        id: "matterhorn/snowfield-guardian",
        priority: 0,
        invoke: (battle, self) => ({
            state: vitality.hasVitality(self) ? update(battle, ref(self), resistance) : battle,
            value: undefined,
        }),
    });
}
