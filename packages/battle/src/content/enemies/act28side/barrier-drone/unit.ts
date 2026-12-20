import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, kinematicShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { protectiveAura } from "../../mechanics/protective-aura.js";
import type { Parameters } from "./parameters.js";

export type BarrierDrone = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = BarrierDrone["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .merge(
                protectiveAura(
                    "barrier-drone/resistance",
                    parameters.radius,
                    "resistance",
                    parameters.resistanceBonus,
                ),
            ),
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}
