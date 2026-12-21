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
import { faceRouteOnEntry, initialCooldown, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { isOperator } from "../arena.js";
import { candidates, capture, normalAttack, sides } from "./action.js";
import { passive } from "./evade.js";
import type { Parameters } from "./parameters.js";
import { acidRain } from "./rain.js";

export type SimulatedCocoon = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedCocoon>;

export type Definition = SimulatedCocoon["definition"];

export function create(parameters: Parameters): Definition {
    const normal = normalAttack(parameters);
    const net = capture(parameters);
    const rain = parameters.enhanced && acidRain(parameters.enhanced.rain);
    const hooks = innateImmunities(parameters.immunities)
        .merge(faceRouteOnEntry)
        .merge(initialCooldown(net.id, parameters.net.initialTicks))
        .merge(passive(parameters.evade));

    return {
        ...baseUnit(parameters),
        hooks:
            rain && parameters.enhanced
                ? hooks.merge(initialCooldown(rain.id, parameters.enhanced.rain.initialTicks))
                : hooks,
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "BOX", offset: [0, 1], halfExtents: [2.475, 1.475] } },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: rain ? [normal, net, rain] : [normal, net],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }
                if (
                    rain &&
                    canStart(battle, ref(self.action.actions.get(rain)!)) &&
                    sides.some((side) => candidates(battle, self, side).some(() => true))
                ) {
                    return { state: battle, value: [rain.id] };
                }
                if (
                    canStart(battle, ref(self.action.actions.get(net)!)) &&
                    sides.some((side) => candidates(battle, self, side).some(isOperator))
                ) {
                    return { state: battle, value: [net.id] };
                }

                return { state: battle, value: [normal.id] };
            },
        },
    };
}
