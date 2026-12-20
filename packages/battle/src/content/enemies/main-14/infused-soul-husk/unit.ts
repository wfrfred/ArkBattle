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
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { captureSoul } from "../../mechanics/soul.js";
import { createSummon } from "./fireball.js";
import type { Parameters } from "./parameters.js";

export type InfusedSoulHusk = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<InfusedSoulHusk>;

export type Definition = InfusedSoulHusk["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 36,
        releaseTicks: 13,
        maxScale: 1,
    });

    const skill = createSummon(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(captureSoul)
            .set(entered, {
                id: "infused-soul-husk/action",
                priority: 0,
                invoke(battle, self) {
                    if (hasAction(self)) {
                        battle = update(
                            battle,
                            ref(self),
                            setRestriction({
                                id: "infused-soul-husk/action",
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
