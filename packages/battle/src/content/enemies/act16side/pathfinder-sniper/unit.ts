import {
    hasExecution,
    ref,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createAttacks } from "./action.js";
import type { Parameters } from "./parameters.js";

export type PathfinderSniper = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    SkillCapability<PathfinderSniper> &
    ActionCapability<PathfinderSniper>;

export type Definition = PathfinderSniper["definition"];

export function create(parameters: Parameters): Definition {
    const attacks = createAttacks(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<PathfinderSniper>((battle, self) =>
            hasExecution(battle, ref(self), "headshot") ? "HeadShot" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "HeadShot",
                sp: parameters.sp,
                activation: null,
                initialize: (battle) => ({ state: battle, value: {} }),
            },
        },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            ...attacks,
        },
    };
}
