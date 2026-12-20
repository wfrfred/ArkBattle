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
import { selectRangedTarget } from "../../common/targeting.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";
import { createSpecial } from "./skill.js";

export type SarkazRoyalCaster = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SarkazRoyalCaster>;

export type Definition = SarkazRoyalCaster["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters);
    const special = createSpecial(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(special.id, parameters.initialTicks)),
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
                const host = ref(self);
                if (hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }

                const ready =
                    canStart(battle, ref(self.action.actions.get(special)!)) &&
                    selectRangedTarget(battle, self, parameters.skillRadius, ["GROUND", "AIR"])
                        .length > 0;

                return { state: battle, value: [ready ? special.id : attack.id] };
            },
        },
    };
}
