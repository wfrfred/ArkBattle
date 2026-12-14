import type { Ref } from "../../core/common/ref.js";
import type { State as BattleState } from "../../core/battle/index.js";
import * as timer from "../../core/common/timer.js";
import { roundToEven } from "../../core/common/math.js";
import { createRequest, deal, type Nature } from "../../core/battle/resource/hp/damage/index.js";

import * as effects from "../../core/effect/index.js";
import { type Definition, type Effect, ref as effectRef } from "../../core/effect/index.js";

import * as units from "../../core/unit/index.js";
import type { Unit } from "../../core/unit/index.js";

import * as offense from "../../core/unit/capability/offense/index.js";
import * as action from "../../core/unit/capability/action/index.js";
import * as locomotion from "../../core/unit/capability/locomotion/index.js";
import { shiftable } from "../../core/unit/capability/shifting/index.js";

import { hasVitality } from "../../core/unit/capability/vitality/index.js";
import { side } from "../../core/unit/capability/classification/index.js";
import * as modifier from "../../core/common/modifier.js";
import { TICKS_PER_SECOND } from "../../core/tick.js";
import type { DeepseaParams, InfectionParams, MireParams, SpeedupParams } from "./definition.js";

const enemySide = side("ENEMY");

interface Modifiers {
    readonly attack: modifier.Modifier | null;
    readonly attackSpeed: modifier.Modifier | null;
    readonly movementSpeed: modifier.Modifier | null;
}

export type SpeedupEffect = Effect<object, Unit>;

export type SpeedupDefinition = Definition<object, Unit>;

export type InfectionState = timer.PeriodicTimer;

export type InfectionEffect = Effect<InfectionState, Unit>;

export type InfectionDefinition = Definition<InfectionState, Unit>;

export interface DeepseaState {
    readonly nextTick: number;
}

export type DeepseaEffect = Effect<DeepseaState, Unit>;

export type DeepseaDefinition = Definition<DeepseaState, Unit>;

export interface MireState {
    readonly nextTick: number;
    readonly stacks: number;
}

export type MireEffect = Effect<MireState, Unit>;

export type MireDefinition = Definition<MireState, Unit>;

function changeModifiers(
    battle: BattleState,
    host: Ref<Unit>,
    id: string,
    modifiers: Modifiers,
): BattleState {
    return units.update(
        battle,
        host,
        units.compose(
            units.optional(
                offense.hasOffense,
                modifiers.attack === null
                    ? offense.removeAttackContribution(id)
                    : offense.setAttackContribution({ id, group: null, value: [modifiers.attack] }),
            ),
            units.optional(
                action.hasAction,
                modifiers.attackSpeed === null
                    ? action.removeSpeedContribution(id)
                    : action.setSpeedContribution({
                          id,
                          group: null,
                          value: [modifiers.attackSpeed],
                      }),
            ),
            units.optional(
                locomotion.hasLocomotion,
                modifiers.movementSpeed === null
                    ? locomotion.removeSpeedContribution(id)
                    : locomotion.setSpeedContribution({
                          id,
                          group: null,
                          value: [modifiers.movementSpeed],
                      }),
            ),
        ),
    );
}

function damage(battle: BattleState, host: Ref<Unit>, amount: number, nature: Nature): BattleState {
    const unit = host.get(battle);
    if (unit === undefined || !hasVitality(unit)) {
        return battle;
    }

    const request = createRequest({
        attackType: "BUFF",
        attackHit: null,
        applyWay: "NONE",
        source: null,
        target: units.ref(unit),
        nature,
        hitRecovery: false,
        parameters: {
            type: "TRUE",
            attack: { power: amount },
        },
    });

    return deal(battle, request).state;
}

export function createSpeedupContact(params: SpeedupParams): SpeedupDefinition {
    const bonus = createSpeedupEffect(params);

    return {
        id: "terrain/speedup/contact",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return effects.install(battle, self.ref.host, bonus, {
                source: null,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };
}

function createSpeedupEffect(params: SpeedupParams): SpeedupDefinition {
    return {
        id: "terrain/speedup",
        group: { type: "UNIQUE", id: "terrain/speedup" },
        initialize: () => ({}),
        onEnable(battle, self) {
            const enemy = enemySide(self.ref.host.get(battle)!);

            return changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: null,
                attackSpeed: enemy ? null : modifier.create({ addition: params.attackSpeedBonus }),
                movementSpeed: enemy
                    ? modifier.create({ finalScaler: params.moveSpeedMultiplier })
                    : null,
            });
        },
        onDisable: (battle, self) =>
            changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: null,
                attackSpeed: null,
                movementSpeed: null,
            }),
    };
}

export function createInfectionEffect(params: InfectionParams): InfectionDefinition {
    return {
        id: "terrain/infection",
        group: {
            type: "DEFAULT",
            id: "terrain/infection",
            priority: roundToEven(1000 * (params.attackBonusRatio + params.attackSpeedBonus)),
        },
        initialize: () => timer.periodic(TICKS_PER_SECOND),
        onEnable(battle, self) {
            return changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: modifier.create({ multiplier: params.attackBonusRatio }),
                attackSpeed: modifier.create({ addition: params.attackSpeedBonus }),
                movementSpeed: null,
            });
        },
        onDisable: (battle, self) =>
            changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: null,
                attackSpeed: null,
                movementSpeed: null,
            }),
        onTick(battle, self) {
            const next = timer.advance(self.state, 1);
            battle = effects.setState(battle, effectRef(self), next.timer);

            return next.triggered
                ? damage(battle, self.ref.host, params.damage, "ENVIRONMENT")
                : battle;
        },
    };
}

export function createDeepseaEffect(params: DeepseaParams): DeepseaDefinition {
    return {
        id: "terrain/deepsea",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick }),
        onEnable(battle, self) {
            return changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: null,
                attackSpeed: modifier.create({ multiplier: params.attackSpeedModifier }),
                movementSpeed: modifier.create({ finalScaler: params.moveSpeedMultiplier }),
            });
        },
        onDisable: (battle, self) =>
            changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: null,
                attackSpeed: null,
                movementSpeed: null,
            }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = effects.setState(battle, effectRef(self), {
                ...self.state,
                nextTick: battle.tick + TICKS_PER_SECOND,
            });

            return damage(battle, self.ref.host, params.damage, "DAMAGE");
        },
    };
}

export function createMireEffect(params: MireParams): MireDefinition {
    function stackModifiers(stacks: number, enemy: boolean): Modifiers {
        return {
            attack: null,
            attackSpeed: modifier.create({ multiplier: stacks * params.attackSpeedPerStack }),
            movementSpeed: enemy
                ? modifier.create({ multiplier: stacks * params.moveSpeedRatioPerStack })
                : null,
        };
    }

    return {
        id: "terrain/mire",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick, stacks: 0 }),
        onEnable(battle, self) {
            if (self.state.stacks === 0) {
                return battle;
            }

            const unit = self.ref.host.get(battle)!;
            const enemy = enemySide(unit);

            return changeModifiers(
                battle,
                self.ref.host,
                `terrain/${self.id}`,
                stackModifiers(self.state.stacks, enemy),
            );
        },
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            const unit = self.ref.host.get(battle)!;

            const enemy = enemySide(unit);
            const gain =
                enemy &&
                shiftable.hasShiftable(unit) &&
                shiftable.resolveMassLevel(battle, unit) >= params.massThreshold
                    ? 2
                    : 1;
            const stacks = Math.min(params.maxStacks, self.state.stacks + gain);
            battle = effects.setState(battle, effectRef(self), {
                stacks,
                nextTick: battle.tick + params.stackIntervalTicks,
            });

            return changeModifiers(
                battle,
                self.ref.host,
                `terrain/${self.id}`,
                stackModifiers(stacks, enemy),
            );
        },
        onDisable: (battle, self) =>
            changeModifiers(battle, self.ref.host, `terrain/${self.id}`, {
                attack: null,
                attackSpeed: null,
                movementSpeed: null,
            }),
    };
}
