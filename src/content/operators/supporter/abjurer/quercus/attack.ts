import type { Healed } from "../../../common/healing.js";
import * as abjurer from "../action.js";

const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 50,
    triggers: [{ type: "RELEASE", offsetTicks: 27 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export function createNormal() {
    return abjurer.createNormal("projectile_quercu", 10, timing);
}
export function createRestore(healScale: number, releaseTicks: number, onHealed?: Healed) {
    return abjurer.restore(
        "projectile_quercu_heal",
        5,
        { ...timing, maxScale: null, triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }] },
        healScale,
        onHealed,
    );
}
