import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createSpecial } from "./action.js";
import type { Parameters } from "./parameters.js";

export type SarkazParadoxBrute = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SarkazParadoxBrute> &
    SkillCapability<SarkazParadoxBrute>;

export type Definition = SarkazParadoxBrute["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 55,
        releaseTicks: 21,
        maxScale: 1,
    });
    const special = createSpecial(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 3, restrictions: [] },
        skill: {
            definition: {
                id: "AOEAttack",
                initialize: (battle) => ({ state: battle, value: {} }),
                activation: null,
                sp: {
                    initial: parameters.initial,
                    capacity: parameters.capacity,
                    recovery: { type: "TIME" },
                    recoverySpeed: { default: 0, min: 0, max: null },
                    recoveryMultiplier: { default: 1, min: 0, max: null },
                },
            },
        },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, special],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready =
                    !self.action.actions.get(special)!.state.spent &&
                    (self.skill.sp?.value ?? 0) >= parameters.cost;

                return { state: battle, value: [ready ? special.id : attack.id] };
            },
        },
    };
}
