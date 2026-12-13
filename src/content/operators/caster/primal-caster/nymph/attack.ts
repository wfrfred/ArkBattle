import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import type { Nymph } from "./unit.js";

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal() {
    return createAttack<Nymph>({
        id: "normal-attack",
        maxTargets: 1,
        timing,
        projectile: { id: "projectile_chr_nymph", speedPerSecond: 10, lifetimeTicks: 300 },
    });
}
