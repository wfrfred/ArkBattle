import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

export function timing(offsetTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 45,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0,
        maxScale: null,
    };
}

export function createNormal() {
    return createMeleeAttack({ id: "normal-attack", damageType: "PHYSICAL", timing: timing(13) });
}
