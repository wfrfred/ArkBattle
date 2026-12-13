import { dp } from "../../../../core/battle/deployment/index.js";
import { targetKilled } from "../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../core/hook.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import type { Placement } from "../../../../core/placement.js";
import type { Deployable } from "../../../../core/unit/capability/deployable/index.js";
import { value } from "../../../../data/blackboard.js";
import type { Talent } from "../../common/parameters/talent.js";

const enemySide = side("ENEMY");

export function hooks(killDp: number): Hooks {
    return Hooks.empty().set(targetKilled, {
        id: "charger/kill-dp",
        priority: 0,
        invoke: (state, { unit }) => ({
            state: enemySide(unit) ? dp.modify(state, killDp) : state,
            value: undefined,
        }),
    });
}

export type RefundLimit = NonNullable<Deployable["definition"]["deployable"]["refund"]>["limit"];

export function resolveRefundLimit(
    type: "BASE" | "CHG-X",
    talents: readonly Talent[],
): RefundLimit {
    if (type === "BASE") {
        return "BASE_COST";
    }

    const refund = talents.find((entry) => entry.key === "10");
    if (refund === undefined || value(refund.blackboard, "withdraw_cost_recover_ratio") !== 1) {
        throw new TypeError("unsupported CHG-X refund talent");
    }

    return "DEPLOYMENT_COST";
}

export function deployable(
    placement: Placement,
    limit: RefundLimit,
): Deployable["definition"]["deployable"] {
    return {
        placement,
        retreatRestrictions: [],
        refund: { rate: 1, limit },
    };
}
