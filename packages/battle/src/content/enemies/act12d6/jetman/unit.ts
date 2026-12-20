import { secondsToTicks } from "../../../../core/tick.js";
import {
    canStart,
    hasExecution,
    ref,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { mode } from "../../../common/mode.js";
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
import type { Parameters } from "./parameters.js";
import { isFlying, takeOff } from "./take-off.js";

export type Jetman = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<Jetman>;

export type Definition = Jetman["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 40,
        releaseTicks: secondsToTicks(0.63),
        maxScale: 1,
    });
    const skill = takeOff(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<Jetman>((_battle, self) => (isFlying(self) ? "Fly" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(skill.id, parameters.initialTicks)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [skill, attack],
            select(battle, self) {
                if (self.blockable.relation === null || hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready = canStart(battle, ref(self.action.actions.get(skill)!));

                return { state: battle, value: [ready ? skill.id : attack.id] };
            },
        },
    };
}
