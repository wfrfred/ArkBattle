import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { mode } from "../../../common/mode.js";
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { melee, ranged } from "./action.js";
import type { Parameters } from "./parameters.js";
import { candidates, cutTree } from "./cut-tree.js";
import { eject, isBird } from "./rebirth.js";

export type BigUglyThing = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<BigUglyThing>;

export type Definition = BigUglyThing["definition"];

export function create(parameters: Parameters): Definition {
    const combat = melee(parameters.meleeScale);
    const skill = cutTree(parameters.cut.cooldownTicks);

    return {
        ...baseUnit(parameters),
        ...mode<BigUglyThing>((_battle, self) => (isBird(self) ? "Bird" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(skill.id, parameters.cut.initialTicks))
            .merge(eject(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: combat.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [ranged, combat, skill],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                if (
                    canStart(battle, ref(self.action.actions.get(skill)!)) &&
                    candidates(battle, self).length > 0
                ) {
                    return { state: battle, value: [skill.id] };
                }

                return {
                    state: battle,
                    value: [self.blockable.relation === null ? ranged.id : combat.id],
                };
            },
        },
    };
}
