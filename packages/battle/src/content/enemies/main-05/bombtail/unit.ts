import { type ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { droneLocomotion, kinematicShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createBomb } from "./action.js";
import type { Parameters } from "./parameters.js";

export type Bombtail = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Bombtail>;

export type Definition = Bombtail["definition"];

export function create(parameters: Parameters): Definition {
    const skill = createBomb(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<Bombtail>((_battle, self) => {
            const bomb = self.action.actions.get(skill)!;

            return bomb.state.spent && bomb.execution === null ? "S1" : "Default";
        }),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(skill.id, parameters.initialTicks)),
        layer: { type: "AIR" },
        locomotion: droneLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [skill],
        },
    };
}
