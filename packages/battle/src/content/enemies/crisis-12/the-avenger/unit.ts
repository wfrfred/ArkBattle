import { create as modifier } from "../../../../core/common/modifier.js";
import {
    hasExecution,
    setState,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasVitality, hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import { mode } from "../../../common/mode.js";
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
import { rebirth } from "../../mechanics/rebirth.js";
import type { Parameters } from "./parameters.js";
import { createRush, isRushing } from "./rush.js";

export type TheAvenger = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<TheAvenger>;

export type Definition = TheAvenger["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 52,
        releaseTicks: 20,
        maxScale: 1,
    });
    const rush = createRush(parameters);
    const bonus = [modifier({ multiplier: parameters.attackBonus })];
    const boost = setAttackContribution({
        id: "the-avenger/atk-up",
        group: null,
        value: (_battle, self) =>
            hasVitality(self) && hpRatio(self) <= parameters.threshold ? bonus : [],
    });

    return {
        ...baseUnit(parameters),
        ...mode<TheAvenger>((battle, self) => {
            const { reborn } = self.action.actions.get(rush)!.state;
            if (isRushing(battle, self)) {
                return reborn ? "Reborn_Rush" : "Default_Rush";
            }

            return reborn ? "Reborn" : "Default";
        }),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(rush.id, parameters.initialTicks))
            .merge(
                rebirth({
                    ...parameters.rebirth,
                    onReturn(battle, host) {
                        const program = host.get(battle)!.action.actions.get(rush)!;

                        return setState(battle, ref(program), { reborn: true });
                    },
                }),
            )
            .set(entered, {
                id: "the-avenger/atk-up",
                priority: 0,
                invoke: (battle, self) => ({
                    state: hasOffense(self) ? update(battle, ref(self), boost) : battle,
                    value: undefined,
                }),
            }),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [rush, attack],
            select(battle, self) {
                const busy = hasExecution(battle, ref(self), null);

                return {
                    state: battle,
                    value: busy ? [] : [self.blockable.relation ? attack.id : rush.id],
                };
            },
        },
    };
}
