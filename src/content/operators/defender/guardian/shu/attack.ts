import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";

export const attackTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    minScale: 0.1,
    maxScale: null,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
};

export const healingTiming: SingleScaledAttackTiming = {
    ...attackTiming,
    durationTicks: 39,
    maxScale: 1,
};

export function resumeAttack(
    battle: BattleState,
    host: Ref<Unit & actions.ActionCapability>,
    normal: string,
    ticks: number,
) {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const action = source.action.actions.get(normal)!;

    return actions.setCooldown(battle, ref(action), {
        ...action.cooldown,
        readyAtTick: battle.tick + ticks,
    });
}
