import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";
import { split } from "./split.js";

export type NucleusCollector = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<NucleusCollector>;

export type Definition = NucleusCollector["definition"];

export function create(parameters: Parameters): Definition {
    const { division } = parameters;
    const ability = division === null ? null : split(division);
    const attack = createNormal(parameters.rangeRadius);
    const hooks = innateImmunities(parameters.immunities)
        .merge(stopDuringAction)
        .merge(faceRouteOnEntry);

    return {
        ...baseUnit(parameters),
        hooks: ability === null ? hooks : hooks.merge(ability.hooks),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: ability === null ? [attack] : [attack, ability.cast],
            select: (state, self) => ({
                state,
                value: hasExecution(state, ref(self), null) ? [] : [attack.id],
            }),
        },
    };
}
