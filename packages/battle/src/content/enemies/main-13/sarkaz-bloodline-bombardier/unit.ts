import { ref } from "../../../../core/common/ref.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { onDefeat } from "../../mechanics/bloodline/spawn.js";
import { createAttack } from "./action.js";
import type { Parameters } from "./parameters.js";

export type SarkazBloodlineBombardier = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SarkazBloodlineBombardier>;

export type Definition = SarkazBloodlineBombardier["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createAttack("attack", parameters);
    const combat = createAttack("combat", parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(onDefeat(parameters.rebirth)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: combat.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [combat, attack],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null)
                    ? []
                    : [self.blockable.relation !== null ? combat.id : attack.id],
            }),
        },
    };
}
