import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createElementalBlockerAttack } from "../../common/elemental-damage.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { rangedAttack } from "./action.js";
import { flight, takeOff, recovery } from "./flight.js";
import type { Parameters } from "./parameters.js";

export type SeaSkimmer = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    action.ActionCapability<SeaSkimmer>;

export type Definition = SeaSkimmer["definition"];

export function create(parameters: Parameters): Definition {
    const melee = createElementalBlockerAttack("PHYSICAL", "EROSION", parameters.epDamageRatio, {
        durationTicks: 40,
        releaseTicks: 20,
        maxScale: 1,
    });
    const ranged = rangedAttack(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<SeaSkimmer>((battle, self) =>
            hasEffectiveEffect(battle, ref(self), flight) ? "Fly" : "Normal",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(takeOff),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: melee.id,
            definitions: [ranged, melee, recovery],
            select(battle, self) {
                const host = ref(self);
                if (action.hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }
                if (hasEffectiveEffect(battle, host, flight)) {
                    return { state: battle, value: [ranged.id] };
                }

                return {
                    state: battle,
                    value: [
                        self.action.actions.get(recovery)!.state.spent ? melee.id : recovery.id,
                    ],
                };
            },
        },
    };
}
