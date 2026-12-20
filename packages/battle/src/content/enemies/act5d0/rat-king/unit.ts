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
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal, createSpell, spellTargets } from "./action.js";
import type { Parameters } from "./parameters.js";
import { shield, enrage, hasShield } from "./talent.js";

export type RatKing = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<RatKing>;

export type Definition = RatKing["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters.rangeRadius);
    const drift = createSpell(parameters, "DriftSand");
    const storm = createSpell(parameters, "SandStorm");
    const { driftSand, sandStorm } = parameters;

    return {
        ...baseUnit(parameters),
        ...mode<RatKing>((_battle, self) => (hasShield(self) ? "Default" : "NoShield")),
        hooks: innateImmunities([...parameters.immunities, "SLEEP"])
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(drift.id, driftSand.initialTicks))
            .merge(initialCooldown(storm.id, sandStorm.initialTicks))
            .merge(shield(parameters))
            .merge(enrage(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, drift, storm],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const driftReady = canStart(battle, ref(self.action.actions.get(drift)!));
                const stormReady = canStart(battle, ref(self.action.actions.get(storm)!));
                if ((!driftReady && !stormReady) || !spellTargets(battle, self).some(() => true)) {
                    return { state: battle, value: [attack.id] };
                }
                if (driftReady && stormReady) {
                    if (driftSand.priority === sandStorm.priority) {
                        return rng.sample(battle, [drift.id, storm.id], 1);
                    }

                    return {
                        state: battle,
                        value: [driftSand.priority > sandStorm.priority ? drift.id : storm.id],
                    };
                }

                return { state: battle, value: [driftReady ? drift.id : storm.id] };
            },
        },
    };
}
