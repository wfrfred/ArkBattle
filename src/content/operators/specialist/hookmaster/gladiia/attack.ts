import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createNormal as normal, normalBehavior } from "../attack.js";

export function timing(durationTicks: number, offsetTicks: number): ScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks }],
    };
}

const id = "projectile_chr_glady";

const normalTiming = timing(54, 17);

export const ordinary = normalBehavior(id, normalTiming);

export function createNormal() {
    return normal(id, normalTiming);
}
