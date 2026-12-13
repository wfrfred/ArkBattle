import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import type { Parameters } from "./parameters.js";
import type { Toska } from "./unit.js";

export function cast<T extends Unit>(
    skill: Extract<Parameters["skill"], { type: "S1" | "S2" }>,
    id: string,
    timing: attack.SingleAttackTiming,
    select: (battle: BattleState, unit: Toska) => readonly Ref<T>[],
    output: attack.PreparedAttackDefinition<object, skills.ActivationRef, Toska, T>["output"],
) {
    const action = attack.createPrepared<object, skills.ActivationRef, Toska, T>({
        id,
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "NONE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              timing,
                              hitType: null,
                              targets: select(battle, unit),
                              data: ref(active),
                          }
                        : null,
            };
        },
        output,
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data, end),
    });
    const definition: skills.Definition<object, object, Toska> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => select(battle, host.get(battle)!).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, self) =>
                paidCast.start(
                    actions.cancelForUnit(battle, host, "CAST"),
                    host,
                    ref(self),
                    action,
                    "CAST_FAILED",
                ),
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    action,
                    (state) => state.round.data,
                    "CAST_ENDED",
                ),
        },
    };

    return { definition, actions: [action], active: [] };
}
