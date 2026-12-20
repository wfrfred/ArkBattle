import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { onDefeat } from "../../mechanics/bloodline/spawn.js";
import type { Parameters } from "./parameters.js";

export type SarkazBloodlineArtisan = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    SkillCapability<SarkazBloodlineArtisan> &
    ActionCapability<SarkazBloodlineArtisan>;

export type Definition = SarkazBloodlineArtisan["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 40,
        releaseTicks: 13,
        maxScale: 1,
    });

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
        skill: {
            definition: {
                id: "charge_gunctrl",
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
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
