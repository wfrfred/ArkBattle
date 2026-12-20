import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { ignition } from "./ignition.js";
import type { Parameters } from "./parameters.js";
import { isOnFire } from "./projectile.js";

export type CabbageSeed = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<CabbageSeed>;

export type Definition = CabbageSeed["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 40,
        releaseTicks: 18,
        maxScale: 1,
    });
    const { cast, hooks } = ignition(parameters.blastScale);

    return {
        ...baseUnit(parameters),
        ...mode<CabbageSeed>((_battle, self) => (isOnFire(self) ? "OnFire" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(hooks),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, cast],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null) ? [] : [attack.id],
            }),
        },
    };
}
