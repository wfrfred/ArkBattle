import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { retainPrimary } from "../../../../common/targeting.js";
import { hasMeleeTarget, normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import type { Operator } from "../../../common/unit.js";
import { selectTargets } from "../attack.js";
import { healSelf, normalTiming } from "./attack.js";
import type { S1 } from "./parameters.js";
import type { Hoederer } from "./unit.js";

function prepare(battle: BattleState, host: Ref<Operator>) {
    return {
        state: battle,
        value: {
            hitType: "PHYSICAL" as const,
            timing: normalTiming,
            data: {},
            targets: selectTargets(battle, host.get(battle)!),
        },
    };
}

export function createS1(skill: S1) {
    return replacement.create<object, object, Hoederer>({
        ...normalMeleeSlot,
        skill,
        normal: {
            prepare,
            onStart: faceTarget,
            output: (battle, host, self) => strikeTargets(battle, host, self, 1),
        },
        enhanced: {
            prepare,
            onStart: faceTarget,
            hasTarget: hasMeleeTarget,
            onRelease(battle, host, self, action) {
                const { round } = self.state;
                const selected = selectTargets(battle, host.get(battle)!);
                const [first, ...rest] = retainPrimary(battle, selected, round.targets[0]);
                if (!first) {
                    return actions.cancel(
                        actions.clearCooldown(battle, action),
                        ref(self),
                        "NO_TARGET",
                    );
                }

                battle = actions.setExecutionState(battle, ref(self), {
                    ...self.state,
                    round: { ...round, targets: [first, ...rest] },
                });

                return healSelf(battle, host, skill.healRatio);
            },
            output: (battle, host, self) => strikeTargets(battle, host, self, skill.scale),
        },
    });
}
