import { ref, type Ref } from "../../../../../core/common/ref.js";
import { remove, type Projectile } from "../../../../../core/projectile/index.js";
import { setExecutionState } from "../../../../../core/unit/capability/action/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import { endActivation } from "../../../../common/actions/paid-cast.js";
import { selectTargets } from "../targeting.js";
import { shell, timing } from "./attack.js";
import { manual } from "./cast.js";
import type { Parameters } from "./parameters.js";
import type { W } from "./unit.js";

interface Cast {
    readonly activation: ActivationRef;
    readonly shot: Ref<Projectile> | null;
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, killSp: number) {
    const launch = shell("projectile_chr_cqbw_s1", 8, 1.2, killSp, skill.scale, skill.stunTicks);
    const action = createPrepared<object, Cast, W>({
        id: "w/hearts",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const unit = host.get(state)!;
            const active = unit.skill.activation;

            return {
                state,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              timing,
                              hitType: "PHYSICAL",
                              targets: selectTargets(state, unit),
                              data: { activation: ref(active), shot: null },
                          }
                        : null,
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { state, value } = launch(battle, host, self.state.round);
            const { round } = self.state;

            return setExecutionState(state, ref(self), {
                ...self.state,
                round: { ...round, data: { ...round.data, shot: value } },
            });
        },
        canFinish: (battle, _host, self) => self.state.round.data.shot?.get(battle) === undefined,
        onEnd(battle, _host, self, _action, end) {
            const { activation, shot } = self.state.round.data;
            if (shot?.get(battle)?.lifecycle === "ACTIVE") {
                battle = remove(battle, shot, "EXPLICIT");
            }

            return endActivation(battle, activation, end);
        },
    });

    return manual(skill, action);
}
