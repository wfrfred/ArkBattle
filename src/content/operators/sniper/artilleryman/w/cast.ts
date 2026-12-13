import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { ActivationRef, Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Attack } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import type { Parameters } from "./parameters.js";
import type { W } from "./unit.js";

export function manual<E extends { readonly activation: ActivationRef }>(
    { id, sp, cost }: Extract<Parameters["skill"], { type: "S1" | "S3" }>,
    action: Attack<object, E, W>,
) {
    const skill: Definition<object, object, W> = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), action, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const owner = host.get(battle);

                return owner?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(owner.action.actions.get("normal-attack")!))
                    : battle;
            },
        },
    };

    return { skill, action };
}
