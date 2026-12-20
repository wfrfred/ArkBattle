import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import { createBlink, blinkOnHit } from "./blink.js";
import type { Parameters } from "./parameters.js";

export type WindListener = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<WindListener>;

export type Definition = WindListener["definition"];

export function create(parameters: Parameters): Definition {
    const skill = silenceableAction(createBlink(parameters.blinkTicks), "BLOCK_START");
    const attack = createNormal(parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(blinkOnHit(skill)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, skill],
            select: (state) => ({ state, value: [attack.id] }),
        },
    };
}
