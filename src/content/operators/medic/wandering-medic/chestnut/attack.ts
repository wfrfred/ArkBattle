import { createHeal, launcher } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export const launchNormal = launcher("projectile_chr_chnut");

export function createNormal(parameters: Parameters) {
    return createHeal<Chestnut>({
        id: "normal-heal",
        ratio: parameters.ratio,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 70,
            triggers: [{ type: "RELEASE", offsetTicks: 25 }],
            minScale: 0.1,
            maxScale: 1,
        },
        launch: launchNormal,
        epFirst: false,
    });
}
