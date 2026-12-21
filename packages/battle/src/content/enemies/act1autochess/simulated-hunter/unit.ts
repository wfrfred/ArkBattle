import * as rng from "../../../../core/battle/rng.js";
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
import { attacks, erosion } from "./attack.js";
import { charging } from "./charge.js";
import { passive } from "./companions.js";
import type { Parameters } from "./parameters.js";
import { skills } from "./skill.js";

export type SimulatedHunter = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedHunter>;

export type Definition = SimulatedHunter["definition"];

export function create(parameters: Parameters): Definition {
    const { attack, combat } = attacks(parameters);
    const abilities = skills(parameters);
    let hooks = innateImmunities(parameters.immunities)
        .merge(stopDuringAction)
        .merge(faceRouteOnEntry)
        .merge(erosion(parameters.epRatio))
        .merge(passive(parameters.enhanced));

    for (const { action, initialTicks } of abilities) {
        hooks = hooks.merge(initialCooldown(action.id, initialTicks));
    }

    return {
        ...baseUnit(parameters),
        hooks,
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: combat.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, combat, ...abilities.map(({ action }) => action)],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null) || charging(battle, ref(self))) {
                    return { state: battle, value: [] };
                }

                const ready = abilities
                    .filter(
                        ({ action, select }) =>
                            canStart(battle, ref(self.action.actions.get(action)!)) &&
                            select(battle, self).length > 0,
                    )
                    .map(({ action }) => action.id);
                const normal = self.blockable.relation ? combat : attack;

                return ready.length > 1
                    ? rng.sample(battle, ready, 1)
                    : { state: battle, value: [ready[0] ?? normal.id] };
            },
        },
    };
}
