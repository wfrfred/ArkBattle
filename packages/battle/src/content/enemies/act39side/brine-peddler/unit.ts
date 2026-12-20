import { isSilenced } from "../../../../core/effects/abnormal/index.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createSpecial, carryBarrel } from "./action.js";
import type { Parameters } from "./parameters.js";

export type BrinePeddler = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<BrinePeddler>;

export type Definition = BrinePeddler["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 36,
        releaseTicks: 14,
        maxScale: 1,
    });
    const special = createSpecial(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<BrinePeddler>((_battle, self) =>
            self.action.actions.get(special)!.state.barrel === "CARRIED" ? "M1" : "M2",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(carryBarrel(parameters, special)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, special],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const state = self.action.actions.get(special)!.state;
                if (state.barrel === "CARRIED") {
                    return { state: battle, value: [] };
                }

                const ready = state.barrel === "READY" && !isSilenced(battle, ref(self));

                return { state: battle, value: [ready ? special.id : attack.id] };
            },
        },
    };
}
