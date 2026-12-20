import { isSilenced, silenceableAction } from "../../../../core/effects/abnormal/index.js";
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
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal, createSpecial } from "./action.js";
import type { Parameters } from "./parameters.js";

export type RemnantHornist = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<RemnantHornist> &
    SkillCapability<RemnantHornist>;

export type Definition = RemnantHornist["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters, "normal-attack");
    const combat = createNormal(parameters, "remnant-hornist/combat");
    const special = silenceableAction(createSpecial(parameters), "BLOCK_START");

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
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "remnant-hornist/sp",
                initialize: (battle) => ({ state: battle, value: {} }),
                activation: null,
                sp: {
                    initial: parameters.initial,
                    capacity: parameters.capacity,
                    recovery: { type: "TIME" },
                    recoverySpeed: { default: parameters.increment, min: 0, max: null },
                    recoveryMultiplier: { default: 1, min: 0, max: null },
                },
            },
        },
        action: {
            engagementAttack: combat.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [combat, attack, special],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const normal = self.blockable.relation === null ? attack.id : combat.id;

                return {
                    state: battle,
                    value:
                        (self.skill.sp?.value ?? 0) >= parameters.spCost &&
                        !isSilenced(battle, ref(self))
                            ? [special.id]
                            : [normal],
                };
            },
        },
    };
}
