import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createNormal as createAlchemyAttack } from "../attack.js";
import type { Homebound } from "./unit.js";

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 45,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal() {
    return createAlchemyAttack<Homebound>(
        { id: "projectile_chr_hbound", speedPerSecond: 15 },
        timing,
    );
}
