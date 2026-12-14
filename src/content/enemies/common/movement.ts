import { perSecondToPerTick, TICKS_PER_SECOND } from "../../../core/tick.js";
import type { Definition as LocomotionDefinition } from "../../../core/unit/capability/locomotion/index.js";
import type { shiftable } from "../../../core/unit/capability/shifting/index.js";

export function walkingLocomotion(moveSpeedPerSecond: number): LocomotionDefinition {
    return {
        speed: {
            default: perSecondToPerTick(moveSpeedPerSecond),
            min: perSecondToPerTick(0.1),
            max: null,
        },
        steeringParameters: {
            steeringFactor: 8 / TICKS_PER_SECOND,
            maxSteeringForce: 10 / TICKS_PER_SECOND ** 2,
        },
        halfBodyWidth: 0.20000000298023224,
    };
}

export function standardShiftable(massLevel: number): shiftable.Definition {
    return {
        massLevel: { default: massLevel, min: 0, max: null },
        restrictions: [],
        body: {
            shape: {
                type: "CAPSULE",
                offset: [0, -0.1],
                radius: 0.1,
                halfLength: 0.1,
                axis: "Y",
            },
            mass: 1,
            frictionFactor: 1,
        },
    };
}
