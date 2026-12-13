import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

export function timing(durationTicks: number, releaseTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export const normalTiming = timing(48, 17);

export function createNormal() {
    return createMeleeAttack({ id: "normal-attack", damageType: "PHYSICAL", timing: normalTiming });
}
