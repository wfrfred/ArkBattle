import { secondsToTicks } from "../../../../../core/tick.js";
import type { TrackingHealParameters } from "../../../common/healing.js";
import type { Operator } from "../../../common/unit.js";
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
    return abjurer.createNormal("projectile_chr_quercu", 10, timing, 1);
}

export function createRestoreParameters(
    projectileId: string,
    healScale: number,
    releaseTicks: number,
): TrackingHealParameters<Operator> {
    return {
        projectile: {
            id: projectileId,
            speedPerSecond: 5,
            lifetimeTicks: secondsToTicks(10),
        },
        timing: {
            ...timing,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
        },
        multiplier: healScale,
        select: abjurer.selectHealTargets(1),
    };
}
