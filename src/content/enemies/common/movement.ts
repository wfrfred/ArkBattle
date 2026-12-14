import { perSecondToPerTick, TICKS_PER_SECOND } from "../../../core/tick.js";
import type { Definition as LocomotionDefinition } from "../../../core/unit/capability/locomotion/index.js";
import type { shiftable } from "../../../core/unit/capability/shifting/index.js";

function locomotion(
    moveSpeedPerSecond: number,
    steeringFactor: number,
    maxSteeringForce: number,
): LocomotionDefinition {
    return {
        speed: {
            default: perSecondToPerTick(moveSpeedPerSecond),
            min: perSecondToPerTick(0.1),
            max: null,
        },
        steeringParameters: {
            steeringFactor: steeringFactor / TICKS_PER_SECOND,
            maxSteeringForce: maxSteeringForce / TICKS_PER_SECOND ** 2,
        },
        halfBodyWidth: 0.20000000298023224,
    };
}

export function standardLocomotion(moveSpeedPerSecond: number): LocomotionDefinition {
    return locomotion(moveSpeedPerSecond, 8, 10);
}

export function droneLocomotion(moveSpeedPerSecond: number): LocomotionDefinition {
    return locomotion(moveSpeedPerSecond, 20, 100);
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

export function kinematicShiftable(massLevel: number): shiftable.Definition {
    return {
        ...standardShiftable(massLevel),
        restrictions: [{ id: "enemy/kinematic", group: null, value: { allows: () => false } }],
    };
}
