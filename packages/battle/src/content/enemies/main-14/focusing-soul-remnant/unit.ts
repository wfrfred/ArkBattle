import {
    hasAction,
    type ActionCapability,
    hasExecution,
    setRestriction,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { captureSoul } from "../../mechanics/soul.js";
import { createNormal } from "./action.js";
import { createLaser } from "./laser.js";
import type { Parameters } from "./parameters.js";

export type FocusingSoulRemnant = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<FocusingSoulRemnant>;

export type Definition = FocusingSoulRemnant["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters);

    const skill = createLaser(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(captureSoul)
            .set(entered, {
                id: "focusing-soul-remnant/action",
                priority: 0,
                invoke(battle, self) {
                    if (hasAction(self)) {
                        battle = update(
                            battle,
                            ref(self),
                            setRestriction({
                                id: "focusing-soul-remnant/action",
                                group: null,
                                value: {
                                    allows: (battle, { self }) =>
                                        !hasExecution(battle, ref(self), null),
                                },
                            }),
                        );
                    }

                    return { state: battle, value: undefined };
                },
            }),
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
        },
    };
}
