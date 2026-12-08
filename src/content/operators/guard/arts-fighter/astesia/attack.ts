import { createAttack } from "../attack.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: null,
};

export function createNormal() {
    return createAttack("normal-attack", timing);
}
