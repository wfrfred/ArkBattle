import { secondsToTicks } from "../../../../core/tick.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createInvisibility } from "../../mechanics/invisibility.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";

export type FamigliaCleaner = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<FamigliaCleaner>;

export type Definition = FamigliaCleaner["definition"];

const invisibility = createInvisibility(secondsToTicks(1));

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(invisibility.hooks),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
