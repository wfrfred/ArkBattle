import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createCharge, charge, firstStrike } from "../../mechanics/charge.js";
import type { Parameters } from "./parameters.js";

export type BountyHunterKnight = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<BountyHunterKnight>;

export type Definition = BountyHunterKnight["definition"];

export function create(parameters: Parameters): Definition {
    const trigger = createCharge(parameters.charge);
    const attack = firstStrike(
        trigger,
        { type: "ARTS", scale: parameters.charge.firstAttackScale, hitRecovery: false },
        {
            durationTicks: 30,
            releaseTicks: 13,
            maxScale: 1,
        },
    );

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(charge(trigger, { waitFirst: true, resetOnFreezeAndLevitate: false })),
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
