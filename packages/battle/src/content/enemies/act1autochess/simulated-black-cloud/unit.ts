import {
    hasAction,
    type ActionCapability,
    hasExecution,
    setRestriction,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, kinematicShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal } from "./action.js";
import { createBarrage } from "./barrage.js";
import { createGrab } from "./grab.js";
import type { Parameters } from "./parameters.js";

export type SimulatedBlackCloud = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedBlackCloud> &
    SkillCapability<SimulatedBlackCloud>;

export type Definition = SimulatedBlackCloud["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createNormal("normal-attack", parameters);
    const combat = createNormal("combat", parameters);
    const grab = createGrab(parameters);
    const fire = createBarrage(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(initialCooldown(grab.id, parameters.grabInitial))
            .merge(initialCooldown(fire.id, parameters.fireInitial))
            .set(entered, {
                id: "simulated-black-cloud/action",
                priority: 0,
                invoke(battle, self) {
                    if (hasAction(self)) {
                        battle = update(
                            battle,
                            ref(self),
                            setRestriction({
                                id: "simulated-black-cloud/action",
                                group: null,
                                value: {
                                    allows: (battle, { self }) =>
                                        !hasExecution(battle, ref(self), null),
                                },
                            }),
                        );
                    }

                    return { state: battle, value: undefined };
                },
            }),
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "simulated-black-cloud/ammo",
                activation: null,
                initialize: (battle) => ({ state: battle, value: {} }),
                sp: {
                    initial: parameters.initial,
                    capacity: parameters.capacity,
                    recovery: { type: "TIME" },
                    recoverySpeed: { default: 0, min: 0, max: null },
                    recoveryMultiplier: { default: 1, min: 0, max: null },
                },
            },
        },
        action: {
            engagementAttack: combat.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [fire, grab, combat, attack],
            select: (battle, self) => ({
                state: battle,
                value: [fire.id, grab.id, self.blockable.relation === null ? attack.id : combat.id],
            }),
        },
    };
}
