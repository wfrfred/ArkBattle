import { createHeal, launcher } from "../attack.js";
import type { Harold } from "./unit.js";

export function createNormal(ratio: number) {
    return createHeal<Harold>({
        id: "normal-heal",
        ratio,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 50,
            triggers: [{ type: "RELEASE", offsetTicks: 20 }],
            minScale: 0.1,
            maxScale: null,
        },
        launch: launcher("projectile_chr_harold"),
        epFirst: false,
    });
}
