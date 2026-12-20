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
import { casterAttack } from "./action.js";
import type { Parameters } from "./parameters.js";
import { transformation, triggers } from "./transformation.js";

export type TranslationSubstrate = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    action.ActionCapability<TranslationSubstrate>;

export type Definition = TranslationSubstrate["definition"];

export function create(parameters: Parameters): Definition {
    const change = transformation(parameters);
    const melee = createBlockerAttack("avenger", "PHYSICAL", {
        durationTicks: 60,
        releaseTicks: 20,
        maxScale: null,
    });
    const ranged = casterAttack(parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        ...mode<TranslationSubstrate>((_battle, self) => {
            switch (self.action.actions.get(change)!.state.form) {
                case null:
                    return "Default";

                case "AVENGER":
                    return "ModeB";

                case "GHOST":
                    return "MoveC";

                case "CASTER":
                    return "ModeD";
            }
        }),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(triggers(parameters, change)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: melee.id,
            definitions: [change, melee, ranged],
            select(battle, self) {
                const { form } = self.action.actions.get(change)!.state;

                if (
                    form === null ||
                    form === "GHOST" ||
                    action.hasExecution(battle, ref(self), null)
                ) {
                    return { state: battle, value: [] };
                }

                return { state: battle, value: [form === "AVENGER" ? melee.id : ranged.id] };
            },
        },
    };
}
