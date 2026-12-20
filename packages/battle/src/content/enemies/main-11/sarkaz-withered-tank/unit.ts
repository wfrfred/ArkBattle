import {
    setRestriction,
    hasAction,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { entered, update, ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createActions } from "./action.js";
import type { Parameters } from "./parameters.js";

export type SarkazWitheredTank = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SarkazWitheredTank> &
    SkillCapability<SarkazWitheredTank>;

export type Definition = SarkazWitheredTank["definition"];

export function create(parameters: Parameters): Definition {
    const { melee, ranged, skill, shot } = createActions(parameters);

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .set(entered, {
                id: "sarkaz-withered-tank/attack",
                priority: 0,
                invoke(battle, self) {
                    if (hasAction(self)) {
                        battle = update(
                            battle,
                            ref(self),
                            setRestriction({
                                id: "sarkaz-withered-tank/attack",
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
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: { definition: skill },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [shot, melee, ranged],
            select: (battle, self) => ({
                state: battle,
                value: [shot.id, self.blockable.relation === null ? ranged.id : melee.id],
            }),
        },
    };
}
