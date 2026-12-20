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
import { createBlockerAttack } from "../../common/attack.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createShot } from "./action.js";
import type { Parameters } from "./parameters.js";
import { resistance } from "./talent.js";

export type MateoGuard = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<MateoGuard>;

export type Definition = MateoGuard["definition"];

export function create(parameters: Parameters): Definition {
    const melee = createBlockerAttack("melee", "PHYSICAL", {
        durationTicks: 40,
        releaseTicks: 15,
        maxScale: 1,
    });
    const shot = createShot(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(shot.id, parameters.initialTicks))
            .merge(resistance(parameters.resistanceRatio)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, shot],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                return {
                    state: battle,
                    value: [self.blockable.relation !== null ? melee.id : shot.id],
                };
            },
        },
    };
}
