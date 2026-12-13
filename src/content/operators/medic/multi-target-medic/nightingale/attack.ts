import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { behavior, slot } from "../../direct-healing.js";
import type { Nightingale } from "./unit.js";

export const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 90,
    triggers: [{ type: "RELEASE", offsetTicks: 27 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal(limit: number) {
    return createPrepared<object, object, Nightingale>({
        ...slot,
        ...behavior<Nightingale>(timing, 1, limit),
    });
}
