import * as rng from "../../../../core/battle/rng.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind } from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { initialCooldown, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createDoom, createNormal } from "./action.js";
import { createLasso } from "./lasso.js";
import { onHalfHealth } from "./madness.js";
import type { Parameters } from "./parameters.js";
import { targets } from "./targeting.js";

export type WillOfSami = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<WillOfSami>;

export type Definition = WillOfSami["definition"];

const stationary = effects.composeEffect(unbalanceImmunity, [selfBind, blockFree]);
const passive = Hooks.empty().set(entered, {
    id: "will-of-sami/passive",
    priority: 0,
    invoke(battle, self) {
        if (shiftable.hasShiftable(self)) {
            const host = ref(self);
            battle = effects.install(battle, host, stationary, {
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
});

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters);
    const lasso = createLasso(parameters.lasso);
    const doom = createDoom(parameters.doom);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(passive)
            .merge(onHalfHealth(parameters.shelterRatio))
            .merge(initialCooldown(lasso.id, parameters.lasso.initialTicks))
            .merge(initialCooldown(doom.id, parameters.doom.initialTicks)),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "BOX", offset: [0, 1], halfExtents: [2.475, 1.475] } },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, lasso, doom],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready: string[] = [];
                if (
                    canStart(battle, ref(self.action.actions.get(lasso.id)!)) &&
                    targets(battle, self).some(() => true)
                ) {
                    ready.push(lasso.id);
                }
                if (canStart(battle, ref(self.action.actions.get(doom.id)!))) {
                    ready.push(doom.id);
                }

                return ready.length > 1
                    ? rng.sample(battle, ready, 1)
                    : { state: battle, value: [ready[0] ?? attack.id] };
            },
        },
    };
}
