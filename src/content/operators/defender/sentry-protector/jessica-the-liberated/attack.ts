import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createShot } from "../attack.js";

export function shot(id: string) {
    return createShot({ id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) });
}

export function timing(durationTicks: number, offsetTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks }],
    };
}

export function closeMode(
    battle: BattleState,
    host: Ref<Unit & actions.ActionCapability>,
    normal: string,
    ticks: number,
) {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const current = host.get(battle);
    if (current?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const attack = current.action.actions.get(normal)!;

    return actions.setCooldown(battle, ref(attack), {
        ...attack.cooldown,
        readyAtTick: battle.tick + ticks,
    });
}
