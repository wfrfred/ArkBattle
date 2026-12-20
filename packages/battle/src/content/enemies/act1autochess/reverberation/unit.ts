import * as action from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { ensemble, synchronize } from "./ensemble.js";
import type { Parameters } from "./parameters.js";
import { resonance } from "./resonance.js";

export type Reverberation = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    action.ActionCapability<Reverberation> &
    SkillCapability<Reverberation>;

export type Definition = Reverberation["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "ARTS", {
        durationTicks: 30,
        releaseTicks: 6,
        maxScale: 1,
    });
    const play = ensemble(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<Reverberation>((_battle, self) =>
            self.action.actions.get(play)!.state.passion ? "Passion" : "Depression",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(resonance(parameters, play))
            .merge(synchronize),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 2, restrictions: [] },
        skill: {
            definition: {
                id: "Skill",
                sp: parameters.sp,
                initialize: (state) => ({ state, value: {} }),
                activation: null,
            },
        },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: attack.id,
            definitions: [attack, play],
            select: (state) => ({ state, value: [attack.id] }),
        },
    };
}
