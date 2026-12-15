import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";

const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 50,
    triggers: [{ type: "RELEASE", offsetTicks: 22 }],
    minScale: 0.1,
    maxScale: null,
};

export function createNormal(id = "normal-attack", timing = normalTiming) {
    return createMeleeAttack({ id, damageType: "PHYSICAL", timing });
}
