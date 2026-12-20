import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { mode } from "../../../common/mode.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createAttack } from "./action.js";
import { forms, isKiller } from "./forms.js";
import type { Parameters } from "./parameters.js";

export type Jesselton = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    SkillCapability<Jesselton> &
    ActionCapability<Jesselton>;

export type Definition = Jesselton["definition"];

export function create(parameters: Parameters): Definition {
    const { action: attack, skill } = createAttack(parameters);

    return {
        ...baseUnit(parameters),
        ...mode<Jesselton>((_battle, self) => (isKiller(self) ? "R" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(forms(parameters)),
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
            definitions: [attack],
        },
    };
}
