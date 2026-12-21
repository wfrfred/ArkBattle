import type { State as BattleState } from "../../../core/battle/index.js";
import { roundToEven } from "../../../core/common/math.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import type { State } from "../../common/actions/attack.js";
import { scale } from "../../common/actions/timeline.js";

export function scheduleNextShot<E extends object>(
    battle: BattleState,
    self: actions.Execution<State<E>>,
    intervalTicks: number,
) {
    const identity = actions.ref(self);
    const current = identity.get(battle);
    const owner = identity.host.get(battle);
    if (current?.lifecycle !== "ACTIVE" || owner?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const { clock } = current.state;
    const { timing } = clock;
    const { definition } = timing;
    const factor =
        definition.type === "FIXED" ? 1 : scale(definition, actions.resolveAttackPeriod(owner));
    const atTick = battle.tick + Math.max(1, roundToEven(intervalTicks * factor));

    // 当前末项已进入后摇。续射保留起手预算，缩放动作在最后一发后重新计算结束点。
    return actions.setExecutionState(battle, identity, {
        ...current.state,
        clock: {
            ...clock,
            timing: {
                ...timing,
                schedule: [...timing.schedule!, { type: "OUTPUT", atTick }],
                finishAtTick: definition.type === "FIXED" ? timing.finishAtTick : null,
            },
        },
    });
}
