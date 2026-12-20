import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { originiumAura } from "./aura.js";
import { conversion, detectPollution } from "./conversion.js";
import type { Parameters } from "./parameters.js";

export type SinfulChimera = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    action.ActionCapability<SinfulChimera>;

export type Definition = SinfulChimera["definition"];

export function create(parameters: Parameters): Definition {
    const timing = { durationTicks: 40, releaseTicks: 23, maxScale: 1 };
    const physical = createBlockerAttack("physical", "PHYSICAL", timing);
    const arts = createBlockerAttack("arts", "ARTS", timing);
    const aura = originiumAura(parameters);
    const change = conversion(aura, parameters.attackBoost);

    return {
        ...baseUnit(parameters),
        ...mode<SinfulChimera>((battle, self) =>
            hasEffectiveEffect(battle, ref(self), aura) ? "Originium" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(detectPollution(change, aura)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: physical.id,
            definitions: [physical, arts, change],
            select(battle, self) {
                const host = ref(self);
                if (action.hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }

                return {
                    state: battle,
                    value: [hasEffectiveEffect(battle, host, aura) ? arts.id : physical.id],
                };
            },
        },
    };
}
