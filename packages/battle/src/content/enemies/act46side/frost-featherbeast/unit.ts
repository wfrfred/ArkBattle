import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import {
    hasExecution,
    ref,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";
import { speedMode, afterUnbalance, inSpeedMode } from "./speed.js";

export type FrostFeatherbeast = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<FrostFeatherbeast>;

export type Definition = FrostFeatherbeast["definition"];

export function create(parameters: Parameters): Definition {
    const skill = silenceableAction(speedMode(parameters.speedScale), "BLOCK_START");
    const attack = createNormal(parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        ...mode<FrostFeatherbeast>((_battle, self) => (inSpeedMode(self) ? "Speed" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(afterUnbalance(skill)),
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
            select: (state, self) => ({
                state,
                value: hasExecution(state, ref(self), skill.id) ? [] : [attack.id],
            }),
        },
    };
}
