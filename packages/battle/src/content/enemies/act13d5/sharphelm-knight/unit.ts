import {
    canStart,
    hasExecution,
    setCooldown,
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
import { rebirth } from "../../mechanics/rebirth.js";
import { createNormal, weaken, weakenTarget } from "./action.js";
import type { Parameters } from "./parameters.js";

export type SharphelmKnight = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SharphelmKnight>;

export type Definition = SharphelmKnight["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters.rangeRadius);
    const skill = weaken(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(skill.id, parameters.initialTicks))
            .merge(
                rebirth({
                    ticks: parameters.rebornTicks,
                    ratio: 0.2,
                    rechargeRatio: 0.2,
                    onReturn(battle, host) {
                        const action = host.get(battle)!.action.actions.get(skill.id)!;

                        return setCooldown(battle, ref(action), {
                            periodTicks: parameters.initialTicks,
                            readyAtTick: battle.tick + parameters.initialTicks,
                        });
                    },
                }),
            ),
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
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready =
                    canStart(battle, ref(self.action.actions.get(skill)!)) &&
                    weakenTarget(battle, self) !== undefined;

                return { state: battle, value: [ready ? skill.id : attack.id] };
            },
        },
    };
}
