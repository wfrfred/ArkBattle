import * as rng from "../../../../core/battle/rng.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { mode } from "../../../common/mode.js";
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createCross, createMark, createNormal, spellTargets } from "./action.js";
import type { Parameters } from "./parameters.js";
import { createShield, shieldTargets } from "./shield.js";
import { reborn, talents } from "./talent.js";

export type Free = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<Free>;

export type Definition = Free["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters.rangeRadius);
    const mark = createMark(parameters.mark);
    const rebornMark = createMark(parameters.rebornMark);
    const cross = createCross(parameters.cross);
    const { shield, rebornShield } = parameters;

    return {
        ...baseUnit(parameters),
        ...mode<Free>((battle, self) => (reborn(battle, ref(self)) ? "Reborn" : "Default")),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(cross.id, parameters.cross.initialTicks))
            .merge(initialCooldown(shield.id, shield.initialTicks))
            .merge(talents(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [
                attack,
                mark,
                rebornMark,
                cross,
                createShield(shield),
                createShield(rebornShield),
            ],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const second = reborn(battle, ref(self));
                const marker = self.action.actions.get(second ? rebornMark : mark)!;
                if (
                    !marker.state.used &&
                    canStart(battle, ref(marker)) &&
                    spellTargets(battle, self).some(() => true)
                ) {
                    return { state: battle, value: [marker.definition.id] };
                }

                const burst = second ? rebornShield : shield;
                const burstReady =
                    canStart(battle, ref(self.action.actions.get(burst.id)!)) &&
                    shieldTargets(battle, self, burst.radius).some(() => true);
                const crossReady =
                    canStart(battle, ref(self.action.actions.get(cross)!)) &&
                    (burstReady || spellTargets(battle, self).some(() => true));
                if (burstReady && crossReady && burst.priority === parameters.cross.priority) {
                    return rng.sample(battle, [cross.id, burst.id], 1);
                }
                if (burstReady && (!crossReady || burst.priority > parameters.cross.priority)) {
                    return { state: battle, value: [burst.id] };
                }

                return { state: battle, value: [crossReady ? cross.id : attack.id] };
            },
        },
    };
}
