import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import {
    hasExecution,
    ref,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createBlink } from "./blink.js";
import type { Parameters } from "./parameters.js";

export type Crownslayer = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Crownslayer>;

export type Definition = Crownslayer["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 30,
        releaseTicks: 14,
        maxScale: 1,
    });
    const blink = silenceableAction(createBlink(parameters), "BLOCK_START");

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(blink.id, parameters.initialTicks)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [blink, attack],
            select(battle, self) {
                const engaged =
                    self.blockable.relation !== null && !hasExecution(battle, ref(self), null);

                return { state: battle, value: engaged ? [blink.id, attack.id] : [] };
            },
        },
    };
}
