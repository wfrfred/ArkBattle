import { install } from "../../../../core/effect/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import type { Parameters } from "./parameters.js";

export type NucleusDrifter = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<NucleusDrifter>;

export type Definition = NucleusDrifter["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(
                Hooks.empty().set(entered, {
                    id: unbalanceImmunity.id,
                    priority: 0,
                    invoke(battle, self) {
                        if (shiftable.hasShiftable(self)) {
                            const host = ref(self);
                            battle = install(battle, host, unbalanceImmunity, {
                                source: host,
                                scopes: [],
                                expiration: { type: "INFINITE" },
                                enabled: true,
                                resistable: false,
                                durable: true,
                            }).state;
                        }

                        return { state: battle, value: undefined };
                    },
                }),
            ),
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
