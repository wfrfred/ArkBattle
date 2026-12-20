import { secondsToTicks } from "../../../../core/tick.js";
import { ref } from "../../../../core/unit/index.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createInvisibility } from "../../mechanics/invisibility.js";
import { createRanged } from "./action.js";
import type { Parameters } from "./parameters.js";

export type InvisibleCrossbowman = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<InvisibleCrossbowman>;

export type Definition = InvisibleCrossbowman["definition"];

const invisibility = createInvisibility(secondsToTicks(3));

export function create(parameters: Parameters): Definition {
    const melee = createBlockerAttack("melee", "PHYSICAL", {
        durationTicks: 30,
        releaseTicks: 16,
        maxScale: 1.1,
    });
    const ranged = createRanged(parameters.rangeRadius);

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
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, ranged],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null)
                    ? []
                    : [self.blockable.relation !== null ? melee.id : ranged.id],
            }),
        },
    };
}
