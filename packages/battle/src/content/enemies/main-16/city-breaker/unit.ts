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
import { createBlockerAttack } from "../../common/attack.js";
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
import { choose, createSpecial } from "./skill.js";

export type CityBreaker = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<CityBreaker>;

export type Definition = CityBreaker["definition"];

export function create(parameters: Parameters): Definition {
    const melee = createBlockerAttack("melee", "PHYSICAL", {
        durationTicks: 60,
        releaseTicks: 22,
        maxScale: 1,
    });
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
        blockable: { volume: 3, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, attack, special],
            select(battle, self) {
                const host = ref(self);
                if (hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }

                const ready =
                    canStart(battle, ref(self.action.actions.get(special)!)) &&
                    choose(battle, self, parameters.rangeRadius, []) !== undefined;

                const normal = self.blockable.relation !== null ? melee.id : attack.id;

                return { state: battle, value: [ready ? special.id : normal] };
            },
        },
    };
}
