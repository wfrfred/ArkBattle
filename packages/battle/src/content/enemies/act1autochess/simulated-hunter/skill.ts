import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { startChase } from "../hunter-spring/chase.js";
import { highestDefense, targets } from "./attack.js";
import { charge } from "./charge.js";
import { springTargets } from "./companions.js";
import { link } from "./line.js";
import type { Parameters } from "./parameters.js";
import type { SimulatedHunter } from "./unit.js";

type Select = (battle: BattleState, owner: SimulatedHunter) => readonly Ref<Unit>[];

function skill(
    id: "1" | "2" | "3",
    clock: { readonly initialTicks: number; readonly cooldownTicks: number },
    durationTicks: number,
    select: Select,
    apply: (battle: BattleState, owner: SimulatedHunter, target: Ref<Unit>) => BattleState,
) {
    const action = create<object, readonly Ref<Unit>[], SimulatedHunter, "CAST">({
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: clock.cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const round = select(battle, host.get(battle)!);

            return {
                state: battle,
                value:
                    round.length === 0
                        ? null
                        : {
                              round,
                              timing: {
                                  type: "FIXED",
                                  durationTicks,
                                  triggers: [{ type: "CAST", offsetTicks: 0 }],
                              },
                          },
            };
        },
        onStart: reportStart,
        onTrigger(battle, host, self) {
            for (const target of self.state.round) {
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (target.get(battle)?.lifecycle === "ACTIVE") {
                    battle = apply(battle, owner, target);
                }
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return {
        action: silenceableAction(action, "BLOCK_START"),
        select,
        initialTicks: clock.initialTicks,
    };
}

export function skills({ charge: rush, enhanced }: Parameters) {
    const result = [
        skill(
            "1",
            rush,
            0,
            (battle, owner) => highestDefense(battle, targets(battle, owner)),
            (battle, owner) => charge(battle, owner, rush),
        ),
    ];
    if (enhanced) {
        const { chase, line } = enhanced;
        result.push(
            skill(
                "2",
                chase,
                chase.durationTicks,
                (battle, owner) => springTargets(battle, owner, "CHASE"),
                (battle, owner, spring) =>
                    startChase(battle, spring, ref(owner), chase.durationTicks),
            ),
            skill(
                "3",
                line,
                0,
                (battle, owner) => springTargets(battle, owner, "LINE"),
                (battle, owner, spring) => link(battle, owner, spring, line),
            ),
        );
    }

    return result;
}
