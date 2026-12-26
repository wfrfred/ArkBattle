import type { State as BattlefieldState } from "../battlefield/state.js";
import type { Id as EffectId } from "../effect/effect.js";
import { Effects } from "../effect/effects.js";
import { replaceIn } from "../common/object.js";
import {
    initialize as initializeLifetime,
    type State as LifetimeState,
} from "../lifetime/lifetime.js";
import { Hooks } from "../hook.js";
import { removed as unitRemoved } from "./unit-hook.js";
import type { Id as ProjectileId } from "../projectile/projectile.js";
import type { Seed } from "../common/rng.js";
import type { Id as UnitId } from "../unit/unit.js";
import { initialize as initializeSchedule, type State as ScheduleState } from "./schedule/state.js";
import { removedHook as scheduleRemovedHook } from "./schedule/operations.js";
import {
    initialize as initializeStatistics,
    removedHook as statisticsRemovedHook,
    type State as StatisticsState,
} from "./statistics.js";
import {
    initialize as initializeLifePoints,
    removedHook as lifePointsRemovedHook,
    type State as LifePointsState,
} from "./life-points.js";
import { Store } from "../common/collection/store.js";
import type { Ref } from "../common/ref.js";
import type { Deployment } from "./deployment/deployment.js";
import type { Event as UnitEvent } from "../unit/event.js";
import type { Event as PresenceEvent } from "../unit/capability/presence/event.js";
import type { Event as ProjectileEvent } from "../projectile/event.js";
import type { Event as EffectsEvent } from "../effects/event.js";
import type { Event as ActionEvent } from "../unit/capability/action/event.js";
import type { Event as SkillEvent } from "../unit/capability/skill/event.js";
import type { Event as ElementalEvent } from "../unit/capability/elemental/event.js";
import type { Event as HpDamageEvent } from "./resource/hp/damage/contract.js";
import type { Event as EpDamageEvent } from "./resource/ep/damage/contract.js";
import type { Event as HpHealingEvent } from "./resource/hp/healing/contract.js";
import type { Event as EpHealingEvent } from "./resource/ep/healing/contract.js";
import type { ContentEvent } from "./event.js";

export interface BattleExecutionState {
    readonly rngState: Seed;
    readonly nextProjectileId: ProjectileId;
    readonly nextEffectId: EffectId;
    readonly nextUnitId: UnitId;
}

const defaultExecution: BattleExecutionState = {
    rngState: 0,
    nextUnitId: 0,
    nextProjectileId: 0,
    nextEffectId: 0,
};

export const DEFAULT_PUSH_MULTIPLIER = 0.5;

export interface Definition {
    readonly moveMultiplier: number;
    readonly pushMultiplier: number;
}

const defaultDefinition: Definition = {
    moveMultiplier: 1,
    pushMultiplier: DEFAULT_PUSH_MULTIPLIER,
};

export type Event =
    | UnitEvent
    | PresenceEvent
    | ProjectileEvent
    | EffectsEvent
    | ActionEvent
    | SkillEvent
    | ElementalEvent
    | HpDamageEvent
    | EpDamageEvent
    | HpHealingEvent
    | EpHealingEvent
    | ContentEvent;

export interface State {
    readonly definition: Definition;
    readonly battlefield: BattlefieldState;
    readonly effects: Effects;
    readonly tick: number;
    readonly execution: BattleExecutionState;
    readonly deployments: Store<Ref<Deployment>, Deployment>;
    readonly lifetime: LifetimeState;
    readonly unitHooks: Hooks;
    readonly schedule: ScheduleState;
    readonly statistics: StatisticsState;
    readonly lifePoints: LifePointsState;
    readonly events: readonly Event[];
}

export interface Result<A> {
    readonly state: State;
    readonly value: A;
}

export function createBattleState(
    battlefield: BattlefieldState,
    execution: BattleExecutionState = defaultExecution,
    tick = 0,
    schedule: ScheduleState = initializeSchedule({ waves: [], branches: {} }),
    definition: Definition = defaultDefinition,
    statistics: StatisticsState = initializeStatistics(0),
    lifePoints: LifePointsState = initializeLifePoints(0, 0),
): State {
    return {
        definition,
        battlefield,
        effects: Effects.empty(),
        tick,
        execution,
        deployments: Store.empty(),
        lifetime: initializeLifetime(),
        unitHooks: Hooks.empty()
            .set(unitRemoved, scheduleRemovedHook)
            .set(unitRemoved, statisticsRemovedHook)
            .set(unitRemoved, lifePointsRemovedHook),
        schedule,
        statistics,
        lifePoints,
        events: [],
    };
}

export function appendEvents(state: State, events: readonly Event[]): State {
    return events.length === 0 ? state : replaceIn(state, ["events"], [...state.events, ...events]);
}
