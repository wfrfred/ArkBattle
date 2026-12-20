import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { mode } from "../../../common/mode.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { flight, grounded } from "./flight.js";
import type { Parameters } from "./parameters.js";

export type AuspiciousParrot = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = AuspiciousParrot["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        ...mode<AuspiciousParrot>((battle, self) => (grounded(battle, self) ? "Stun" : "Fly")),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .merge(flight(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}
