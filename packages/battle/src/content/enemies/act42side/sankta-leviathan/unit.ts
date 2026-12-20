import { type ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, kinematicShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { selfFear } from "../../mechanics/self-fear.js";
import { createRoar } from "./action.js";
import type { Parameters } from "./parameters.js";

export type SanktaLeviathan = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SanktaLeviathan>;

export type Definition = SanktaLeviathan["definition"];

export function create(parameters: Parameters): Definition {
    const skill = createRoar(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(selfFear(parameters.selfFear))
            .merge(initialCooldown(skill.id, parameters.initialTicks)),
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [skill],
        },
    };
}
