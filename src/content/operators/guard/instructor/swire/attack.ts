import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 21 }],
    minScale: 0.1,
    maxScale: 1.1,
};

export function createAttack(id: string) {
    return createMeleeAttack({ id, damageType: "PHYSICAL", timing });
}

export function createNormal() {
    return createAttack("normal-attack");
}
