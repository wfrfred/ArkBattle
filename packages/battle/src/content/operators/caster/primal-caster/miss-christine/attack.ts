import { secondsToTicks } from "../../../../../core/tick.js";
import { createAttack } from "../attack.js";
import type { Christ } from "./unit.js";

export function createNormal() {
    return createAttack<Christ>({
        id: "normal-attack",
        maxTargets: 1,
        projectile: {
            id: "projectile_chr_christ",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });
}
