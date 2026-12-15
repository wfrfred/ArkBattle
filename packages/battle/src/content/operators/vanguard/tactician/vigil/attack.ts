import { createSessionNormal } from "../attack.js";
import type { Vigil } from "./unit.js";

export function createNormal() {
    return createSessionNormal<Vigil>(
        {
            type: "SCALED",
            beginTicks: 1,
            durationTicks: 30,
            minScale: 0,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 8 }],
        },
        { id: "projectile_chr_vigil", speedPerSecond: 10 },
    );
}
