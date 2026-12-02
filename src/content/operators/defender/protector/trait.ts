import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";

export function blockedDefense(id: string, amount: number): Hooks {
    if (amount === 0) {
        return Hooks.empty();
    }

    const contribution = [modifier({ multiplier: amount })];
    const change = vitality.setContribution("defense", {
        id,
        group: null,
        value: (_battle, target) =>
            blocker.hasBlocker(target) && target.blocker.relations.length > 0 ? contribution : [],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: vitality.hasVitality(self) ? update(battle, ref(self), change) : battle,
            value: undefined,
        }),
    });
}
