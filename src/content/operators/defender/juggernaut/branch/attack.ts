import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

export const attackTiming = (
    durationTicks: number,
    releaseTicks: number,
): SingleScaledAttackTiming => ({
    type: "SCALED",
    beginTicks: 0,
    durationTicks,
    triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
    minScale: 0.1,
    maxScale: 1,
});

export function createNormal() {
    return createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: attackTiming(46, 22),
    });
}
