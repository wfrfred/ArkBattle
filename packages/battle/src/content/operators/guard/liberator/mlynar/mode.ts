import { ref } from "../../../../../core/common/ref.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { charging, disengage, engage, type Charge } from "../trait.js";
import type { Parameters } from "./parameters.js";
import type { Mlynar } from "./unit.js";

export const startupId = "mlynar/start";

type Activation = skills.ActivationDefinition<Charge, object, Mlynar>;

export function mode(
    charge: Parameters["charge"],
    skill: Parameters["skill"],
    attackId: string,
    callbacks: Required<Pick<Activation, "onStart" | "onEnd">> & Pick<Activation, "operations">,
): skills.Definition<Charge, object, Mlynar> {
    return {
        ...charging(charge),
        id: skill.id,
        sp: skill.sp,
        activation: {
            trigger: "MANUAL",
            startup: startupId,
            ignoreRestrictions: [],
            cost: skill.cost,
            requirement: skill.cost,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            ...callbacks,
            onStart(battle, host, self, skillRef) {
                battle = callbacks.onStart(battle, host, self, skillRef);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? engage(battle, host)
                    : battle;
            },
            onEnd(battle, host, self, skillRef, end) {
                battle = resetAttack(battle, host, attackId);
                battle = callbacks.onEnd(battle, host, self, skillRef, end);

                return disengage(battle, host);
            },
        },
    };
}
