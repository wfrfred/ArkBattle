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
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";
import { createShield } from "./shield.js";

export type Mudrock = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<Mudrock>;

export type Definition = Mudrock["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters.attackBonus);
    const { initial, refresh } = createShield(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities([...parameters.immunities, "SLEEP"])
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(refresh.id, parameters.refresh.initialTicks))
            .merge(initial),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, refresh],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready = canStart(battle, ref(self.action.actions.get(refresh)!));

                return { state: battle, value: [ready ? refresh.id : attack.id] };
            },
        },
    };
}
