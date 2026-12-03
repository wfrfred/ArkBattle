import { dp } from "../../../../core/battle/deployment/index.js";
import { targetKilled } from "../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../core/hook.js";
import { hasClassification } from "../../../../core/unit/capability/classification/index.js";
import type { Deployable } from "../../../../core/unit/capability/deployable/index.js";

export function hooks(killDp: number): Hooks {
    return Hooks.empty().set(targetKilled, {
        id: "charger/kill-dp",
        priority: 0,
        invoke: (state, { unit }) => ({
            state:
                hasClassification(unit) && unit.definition.classification.side === "ENEMY"
                    ? dp.modify(state, killDp)
                    : state,
            value: undefined,
        }),
    });
}

export type RefundLimit = NonNullable<Deployable["definition"]["deployable"]["refund"]>["limit"];

export function deployable(limit: RefundLimit): Deployable["definition"]["deployable"] {
    return {
        retreatRestrictions: [],
        refund: { rate: 1, limit },
    };
}
