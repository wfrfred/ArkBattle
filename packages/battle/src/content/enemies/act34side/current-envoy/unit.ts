import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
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
import { execution } from "./execution.js";
import type { Parameters } from "./parameters.js";

export type CurrentEnvoy = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<CurrentEnvoy>;

export type Definition = CurrentEnvoy["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 64,
        releaseTicks: 22,
        maxScale: 1,
    });

    const { cast, select, enhanced } = execution(parameters, attack.id);

    return {
        ...baseUnit(parameters),
        ...mode<CurrentEnvoy>((battle, self) =>
            hasEffectiveEffect(battle, ref(self), enhanced) ? "1" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, cast],
            select,
        },
    };
}
