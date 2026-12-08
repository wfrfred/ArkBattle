import { Hooks } from "../../../core/hook.js";
import { perSecondToPerTick, TICKS_PER_SECOND } from "../../../core/tick.js";
import { ref } from "../../../core/unit/index.js";
import * as unitHooks from "../../../core/unit/hook.js";
import { hasExecution, type ActionCapability } from "../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../core/unit/capability/shifting/index.js";
import { enemyBursts } from "../../../core/effects/elemental/index.js";
import {
    actionAttributes,
    elemental,
    offense,
    targetable,
    vitality,
} from "../../common/capabilities.js";
import { enemyId, type Parameters } from "./parameters.js";
import type { Enemy } from "../enemy.js";
import { faceRoute, restrictMovementDuringAction } from "../hook.js";
import { createMelee, createRanged } from "./action.js";

export type Crossbowman = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Crossbowman>;

export type Definition = Crossbowman["definition"];

export function create(parameters: Parameters) {
    const melee = createMelee();
    const ranged = createRanged(parameters.rangeRadius);

    return {
        id: enemyId,
        hooks: Hooks.empty()
            .set(unitHooks.entered, {
                id: "enemy/restrict-movement-during-action",
                priority: 0,
                invoke: restrictMovementDuringAction,
            })
            .set(unitHooks.entered, {
                id: "enemy/face-route",
                priority: 0,
                invoke: faceRoute,
            }),
        elemental: elemental({
            maxEp: parameters.rank === "BOSS" ? 2000 : 1000,
            elementResistance: parameters.elementResistance,
            damageResistance: parameters.damageResistance,
            bursts: enemyBursts,
        }),
        facing: { restrictions: [] },
        vitality: vitality({
            maxHp: parameters.maxHp,
            defense: parameters.defense,
            resistance: parameters.resistance,
            recoverySpeed: parameters.recoverySpeed,
        }),
        offense: offense(parameters.attack),
        classification: {
            type: "ENEMY",
            side: "ENEMY",
            filterTags: parameters.filterTags,
            rank: parameters.rank,
        },
        layer: { type: "GROUND" },
        hitbox: {
            shape: { type: "CIRCLE", offset: [0, 0], radius: 0.2 },
        },
        blockable: { volume: 1, restrictions: [] },
        locomotion: {
            speed: {
                default: perSecondToPerTick(parameters.moveSpeedPerSecond),
                min: perSecondToPerTick(0.1),
                max: null,
            },
            steeringParameters: {
                steeringFactor: 8 / TICKS_PER_SECOND,
                maxSteeringForce: 10 / TICKS_PER_SECOND ** 2,
            },
            halfBodyWidth: 0.20000000298023224,
        },
        shiftable: {
            massLevel: { default: parameters.massLevel, min: 0, max: null },
            restrictions: [],
            body: {
                shape: {
                    type: "CAPSULE",
                    offset: [0, -0.1],
                    radius: 0.1,
                    halfLength: 0.1,
                    axis: "Y",
                },
                mass: 1,
                frictionFactor: 1,
            },
        },
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        targetable: targetable("DEFAULT", "ROUTE_DISTANCE", parameters.taunt),
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, ranged],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null)
                    ? []
                    : [self.blockable.relation !== null ? melee.id : ranged.id],
            }),
        },
    } satisfies Definition;
}
