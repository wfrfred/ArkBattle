import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { heal, wounded } from "../healing.js";
import type { Parameters } from "./parameters.js";
import type { Saria } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const cast = createPrepared<object, { readonly activation: skills.ActivationRef }, Saria>({
        id: "saria/medicine-dispensing",
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "NONE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const activation = source.skill.activation;
            if (activation?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: null,
                    timing: {
                        type: "FIXED",
                        durationTicks: 30,
                        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
                    },
                    targets: wounded(battle, source, skill.range).map(ref).toArray(),
                    data: { activation: ref(activation) },
                },
            };
        },
        output: (battle, host, self) =>
            heal(battle, host, self, self.state.round.targets, skill.scale),
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, object, Saria> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) =>
                wounded(battle, host.get(battle)!, skill.range).some(() => true),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, self) =>
                paidCast.start(
                    actions.cancelForUnit(battle, host, "CAST"),
                    host,
                    ref(self),
                    cast,
                    "CAST_FAILED",
                ),
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "CAST_ENDED",
                ),
        },
    };

    return { cast, skill: definition };
}
