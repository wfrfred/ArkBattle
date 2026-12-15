import { secondsToTicks } from "../../../../../core/tick.js";
import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { slot } from "../../direct-healing.js";
import { normal } from "../attack.js";
import type { Lumen } from "./unit.js";

export function timing(offsetTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 40,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export function projectile(id: string) {
    return { id, speedPerSecond: 8, lifetimeTicks: secondsToTicks(10) };
}

export const ordinary = normal(projectile("projectile_chr_lumen"), timing(12), timing(14));

export function createNormal() {
    return createPrepared<object, object, Lumen>({ ...slot, ...ordinary });
}
