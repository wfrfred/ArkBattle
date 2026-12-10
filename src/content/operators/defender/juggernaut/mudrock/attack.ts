import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 19 }],
    minScale: 0.1,
    maxScale: 1,
} satisfies SingleScaledAttackTiming;

export function createNormal() {
    return createMeleeAttack({ id: "normal-attack", damageType: "PHYSICAL", timing });
}
