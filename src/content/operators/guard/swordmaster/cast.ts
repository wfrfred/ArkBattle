import { ref } from "../../../../core/common/ref.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type * as skills from "../../../../core/unit/capability/skill/index.js";
import * as paidCast from "../../../common/actions/paid-cast.js";
import { normalMeleeSlot } from "../../common/attack.js";
import type { ActionSlot } from "../../../common/actions/timed.js";

export interface Cast {
    readonly activation: skills.ActivationRef;
}

export const castSlot = {
    normalAttack: false,
    period: { type: "FIXED", ticks: 0 },
    initialize: (battle) => ({ state: battle, value: {} }),
} satisfies Omit<ActionSlot<object>, "id" | "applyWay">;

type Host = actions.ActionCapability & skills.SkillCapability;

export function manualCast<H extends Host, E extends { readonly round: { readonly data: Cast } }>(
    skill: { readonly id: string; readonly sp: skills.SpDefinition; readonly cost: number },
    cast: actions.Definition<object, E, H>,
    options: {
        readonly startup: string | null;
        readonly resetCooldown: boolean;
        readonly accepts: skills.SkillCallback<object, object, H, boolean>;
    },
): skills.Definition<object, object, H> {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: options.startup,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts: options.accepts,
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(
                    battle,
                    host,
                    "INTERRUPTED",
                    (_battle, { definition }) => definition.normalAttack,
                );

                return paidCast.start(battle, host, ref(self), cast, "INTERRUPTED");
            },
            onEnd(battle, host, self) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const source = host.get(battle);

                return options.resetCooldown && source?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(
                          battle,
                          ref(source.action.actions.get(normalMeleeSlot.id)!),
                      )
                    : battle;
            },
        },
    };
}
