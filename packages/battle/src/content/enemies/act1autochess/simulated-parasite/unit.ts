import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { mode } from "../../../common/mode.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { isParasitic, parasitism } from "./parasitism.js";
import type { Parameters } from "./parameters.js";

export type SimulatedParasite = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = SimulatedParasite["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        ...mode<SimulatedParasite>((battle, self) =>
            isParasitic(battle, self) ? "Parasitic" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .merge(parasitism(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}
