import { shooting } from "../attack.js";
import type { Program } from "../magazine.js";
import type { SnowHunter } from "./unit.js";

export function normal(magazine: Program<SnowHunter>, scale: number) {
    return shooting(magazine, {
        id: "hunter/arrow",
        scale,
        replacement: false,
        timing: {
            type: "SCALED",
            beginTicks: 5,
            durationTicks: 48,
            minScale: 0,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 2 }],
        },
    });
}
