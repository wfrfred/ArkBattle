import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createNormal as alchemyAttack } from "../attack.js";
import type { Thorns } from "./unit.js";

export function timing(offsetTicks: number): ScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 45,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export const projectile = { id: "projectile_chr_thorn2", speedPerSecond: 10 };

export function createNormal(offsetTicks: number) {
    return alchemyAttack<Thorns>(projectile, timing(offsetTicks));
}
