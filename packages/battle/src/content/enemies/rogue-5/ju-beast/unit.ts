import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { combatAoe, onBlock, trample } from "./combat.js";
import { outOfControl } from "./departure.js";
import type { Parameters } from "./parameters.js";
import { huge, overload } from "./talent.js";

export type JuBeast = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<JuBeast>;

export type Definition = JuBeast["definition"];

export function create(parameters: Parameters): Definition {
    const combat = combatAoe(parameters.combat);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(huge(parameters))
            .merge(trample(parameters.trample))
            .merge(onBlock(combat))
            .merge(overload(parameters.overload))
            .merge(outOfControl(parameters.departureScale)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 3, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [combat],
            select: (state) => ({ state, value: [] }),
        },
    };
}
