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
import { selectOpening, createNormal, createSpecial, createOpening } from "./action.js";
import type { Parameters } from "./parameters.js";

export type ImperialArmor = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<ImperialArmor>;

export type Definition = ImperialArmor["definition"];

export function create(parameters: Parameters): Definition {
    const opening = createOpening(parameters);
    const melee = createBlockerAttack("melee", "PHYSICAL", {
        durationTicks: 60,
        releaseTicks: 34,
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
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, special, melee, opening],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const blocked = self.blockable.relation !== null;
                if (
                    !self.action.actions.get(opening)!.state.spent &&
                    selectOpening(battle, self).length > 0
                ) {
                    return { state: battle, value: [opening.id] };
                }

                const normal = blocked ? melee.id : attack.id;
                const ready = blocked && canStart(battle, ref(self.action.actions.get(special)!));

                return {
                    state: battle,
                    value: [ready ? special.id : normal],
                };
            },
        },
    };
}
