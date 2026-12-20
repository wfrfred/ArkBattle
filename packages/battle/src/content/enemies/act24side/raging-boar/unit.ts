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
import { crash } from "./crash.js";
import type { Parameters } from "./parameters.js";

export type RagingBoar = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<RagingBoar>;

export type Definition = RagingBoar["definition"];

export function create(parameters: Parameters): Definition {
    const trigger = createCharge(parameters.charge);
    const attack = firstStrike(
        trigger,
        { type: "PHYSICAL", scale: parameters.charge.firstAttackScale, hitRecovery: true },
        {
            durationTicks: 24,
            releaseTicks: 7,
            maxScale: 1,
        },
    );

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(crash(parameters.crashScale))
            .merge(charge(trigger, { waitFirst: false, resetOnFreezeAndLevitate: true })),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 2, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
