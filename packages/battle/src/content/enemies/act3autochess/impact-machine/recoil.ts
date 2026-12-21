import { targetApplied } from "../../../../core/battle/resource/hp/damage/index.js";
import { effectiveMap } from "../../../../core/battlefield/navigation/query.js";
import { Hooks } from "../../../../core/hook.js";
import { hasAction, setState } from "../../../../core/unit/capability/action/index.js";
import { hasFacing, sign } from "../../../../core/unit/capability/facing/index.js";
import { hasLocomotion, reflect } from "../../../../core/unit/capability/locomotion/index.js";
import { ref, setPosition, tick, update } from "../../../../core/unit/index.js";
import { launcher } from "./action.js";
import type { Parameters } from "./parameters.js";

export function recoil({ threshold, step, maxPerTick }: Parameters["recoil"]): Hooks {
    return Hooks.empty()
        .set(targetApplied, {
            id: "impact-machine/charge",
            priority: 0,
            invoke(battle, { request, application }) {
                const unit = request.target.get(battle);
                const action = unit && hasAction(unit) && unit.action.actions.get(launcher);
                if (action && action.state.phase === "STOPPED" && application.hpLoss > 0) {
                    const total = action.state.remainder + application.hpLoss;
                    // #79661 用定点实商入账，再独立取余。
                    battle = setState(battle, ref(action), {
                        phase: "STOPPED",
                        remainder: total % threshold,
                        balance: action.state.balance + (total / threshold) * step,
                    });
                }

                return { state: battle, value: undefined };
            },
        })
        .set(tick, {
            id: "impact-machine/recoil",
            priority: 0,
            invoke(battle, unit) {
                const action = hasAction(unit) && unit.action.actions.get(launcher);
                if (
                    action &&
                    action.state.phase === "STOPPED" &&
                    action.state.balance > 0 &&
                    hasFacing(unit) &&
                    hasLocomotion(unit)
                ) {
                    const { balance } = action.state;
                    const distance = Math.min(balance, maxPerTick);
                    const [x, y] = unit.position;
                    const map = effectiveMap(battle.battlefield.navigation, unit.locomotion.mode);
                    const [next] = reflect(
                        unit.position,
                        [x - sign(unit.facing.direction) * distance, y],
                        map,
                    );
                    battle = setState(battle, ref(action), {
                        ...action.state,
                        balance: balance - distance,
                    });
                    battle = update(battle, ref(unit), setPosition([next, y]));
                }

                return { state: battle, value: undefined };
            },
        });
}
