import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { droneLocomotion, kinematicShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";

export type Yokai = Enemy & Blockable & Shiftable & Route & Presence;

export type ArmedYokai = Yokai & ActionCapability<ArmedYokai>;

export type Definition = Yokai["definition"] | ArmedYokai["definition"];

export function create(parameters: Parameters): Definition {
    const base = {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities).merge(faceRouteOnEntry),
        layer: { type: "AIR" },
        locomotion: droneLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    } satisfies Yokai["definition"];

    const { attackAction } = parameters;
    if (attackAction === null) {
        return base;
    }

    const attack = createNormal(attackAction.rangeRadius);

    return {
        ...base,
        hooks: base.hooks.merge(stopDuringAction),
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(attackAction.attackSpeed, attackAction.baseAttackTime),
            definitions: [attack],
        },
    } satisfies ArmedYokai["definition"];
}
