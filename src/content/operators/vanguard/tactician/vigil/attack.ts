import { createSessionNormal, timing } from "../attack.js";
import type { Vigil } from "./unit.js";

export function createNormal() {
    return createSessionNormal<Vigil>(
        timing({ beginTicks: 1, releaseTicks: 8, minScale: 0, maxScale: null }),
        { id: "projectile_chr_vigil", speedPerSecond: 10 },
    );
}
