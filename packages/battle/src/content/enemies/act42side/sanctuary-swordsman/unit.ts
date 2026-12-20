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
import { enhance } from "./enhance.js";
import type { Parameters } from "./parameters.js";

export type SanctuarySwordsman = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    SkillCapability<SanctuarySwordsman> &
    ActionCapability<SanctuarySwordsman>;

export type Definition = SanctuarySwordsman["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 40,
        releaseTicks: 13,
        maxScale: 1,
    });
    const { cast, skill } = enhance(parameters);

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
        skill: { definition: skill },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, cast],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null) ? [] : [attack.id],
            }),
        },
    };
}
