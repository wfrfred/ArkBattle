import {
    ref,
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { splitOnDeath } from "../../mechanics/infestation/split.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";

export type MutantGiantRockSpider = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<MutantGiantRockSpider>;

export type Definition = MutantGiantRockSpider["definition"];

export function create(parameters: Parameters): Definition {
    const skill = createSkill(parameters);
    const attack = createNormal(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(skill.id, parameters.initialTicks))
            .merge(splitOnDeath(parameters.deathrattle)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, skill],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready = canStart(battle, ref(self.action.actions.get(skill)!));

                return { state: battle, value: [ready ? skill.id : attack.id] };
            },
        },
    };
}
