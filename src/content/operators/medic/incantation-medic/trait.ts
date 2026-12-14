import type { AppliedHook } from "../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../core/battle/resource/hp/healing/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { Operator } from "../../common/unit.js";
import { targets } from "../direct-healing.js";

export function healOnDamage(host: Ref<Operator>, scale: number): AppliedHook {
    return {
        id: "incantation-medic/heal",
        priority: 0,
        accepts: (_battle, { request, received }) =>
            request.nature !== "LOSS" && received.amount > 0,
        invoke(battle, { received }) {
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE") {
                return { state: battle, value: undefined };
            }

            const [target] = targets(battle, source, 1);
            if (target) {
                battle = heal(battle, {
                    source: host,
                    target,
                    parameters: { power: received.amount, multiplier: scale },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    };
}
