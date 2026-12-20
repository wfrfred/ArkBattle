import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { droneLocomotion, kinematicShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { protectiveAura } from "../../mechanics/protective-aura.js";
import type { Parameters } from "./parameters.js";

export type DefenseDrone = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = DefenseDrone["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .merge(
                protectiveAura(
                    "defense-drone/defense",
                    parameters.radius,
                    "defense",
                    parameters.defenseBonus,
                ),
            ),
        layer: { type: "AIR" },
        locomotion: droneLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}
