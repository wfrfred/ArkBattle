import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    durationTicks: 36,
    minScale: 0.1,
    maxScale: null,
};

type DamageType = "PHYSICAL" | "ARTS";

export function createNormal() {
    return createAttack("normal-attack", "PHYSICAL");
}

export function createAttack(id: string, damageType: DamageType) {
    return createMeleeAttack({ id, damageType, timing });
}
