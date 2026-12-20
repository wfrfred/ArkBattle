import { ref } from "../../../../core/unit/index.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { mode } from "../../../common/mode.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createRanged } from "./action.js";
import type { Parameters } from "./parameters.js";
import { isIgnited, talent } from "./talent.js";

export type Skullshatterer = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Skullshatterer>;

export type Definition = Skullshatterer["definition"];

export function create(parameters: Parameters): Definition {
    const melee = createBlockerAttack("melee", "PHYSICAL", {
        durationTicks: 77,
        releaseTicks: 53,
        maxScale: null,
    });
    const ranged = createRanged(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<Skullshatterer>((_battle, self) => (isIgnited(self) ? "Ignite" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(talent(parameters)),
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
