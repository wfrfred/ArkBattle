import { ref } from "../../../../core/unit/index.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createStrike } from "./action.js";
import type { Parameters } from "./parameters.js";
import { blackFog } from "./black-fog.js";

export type DemonicBlade = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<DemonicBlade>;

export type Definition = DemonicBlade["definition"];

export function create(parameters: Parameters): Definition {
    const melee = createBlockerAttack("melee", "PHYSICAL", {
        durationTicks: 55,
        releaseTicks: 28,
        maxScale: 1,
    });
    const strike = createStrike(parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(blackFog(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, strike],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null)
                    ? []
                    : [self.blockable.relation !== null ? melee.id : strike.id],
            }),
        },
    };
}
