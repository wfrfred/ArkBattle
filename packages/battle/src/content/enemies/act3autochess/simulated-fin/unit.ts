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
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { attacks, discharge, nearby } from "./action.js";
import type { Parameters } from "./parameters.js";
import { powered, shield } from "./shield.js";
import { weather } from "./weather.js";

export type SimulatedFin = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedFin>;

export type Definition = SimulatedFin["definition"];

export function create(parameters: Parameters): Definition {
    const { attack, powerAttack } = attacks(parameters);
    const skill = discharge(parameters.discharge);
    const protection = shield(parameters.reduction);
    const hooks = innateImmunities(parameters.immunities)
        .merge(stopDuringAction)
        .merge(faceRouteOnEntry)
        .merge(initialCooldown(skill.id, parameters.discharge.initialTicks))
        .merge(protection.hooks);

    return {
        ...baseUnit(parameters),
        hooks: parameters.enhanced ? hooks.merge(weather(parameters.enhanced.weather)) : hooks,
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, powerAttack, skill, protection.action],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }
                if (
                    self.blockable.relation &&
                    powered(battle, ref(self)) &&
                    canStart(battle, ref(self.action.actions.get(powerAttack)!))
                ) {
                    return { state: battle, value: [powerAttack.id] };
                }
                if (
                    canStart(battle, ref(self.action.actions.get(skill)!)) &&
                    nearby(battle, self, parameters.discharge.radius).some(() => true)
                ) {
                    return { state: battle, value: [skill.id] };
                }

                return { state: battle, value: [attack.id] };
            },
        },
    };
}
