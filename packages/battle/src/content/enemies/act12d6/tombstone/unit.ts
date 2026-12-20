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
import { mode } from "../../../common/mode.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { melee, ranged, rangedAttackScale, switchMode } from "./action.js";
import type { Parameters } from "./parameters.js";
import { refreshShield } from "./shield.js";

export type Tombstone = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Tombstone>;

export type Definition = Tombstone["definition"];

export function create(parameters: Parameters): Definition {
    const attack = ranged(parameters.rangeRadius);
    const skill = refreshShield(parameters.shield);

    return {
        ...baseUnit(parameters),
        ...mode<Tombstone>((_battle, self) =>
            self.action.actions.get(melee)!.state.ignite ? "Ignite" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(skill.id, parameters.shield.initialTicks))
            .merge(switchMode)
            .merge(rangedAttackScale(parameters.rangedScale)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, melee, skill],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                if (canStart(battle, ref(self.action.actions.get(skill)!))) {
                    return { state: battle, value: [skill.id] };
                }

                return {
                    state: battle,
                    value: [self.blockable.relation === null ? attack.id : melee.id],
                };
            },
        },
    };
}
