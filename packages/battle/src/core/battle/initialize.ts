import { createBattleState, type Definition, type State } from "./state.js";
import {
    install,
    type Definition as EffectDefinition,
    type StackDefinition as StackEffectDefinition,
    type Expiration,
} from "../effect/index.js";
import { assert, assertNonnegativeNumber } from "../common/assert.js";
import { create as createBattlefield } from "../battlefield/state.js";
import type { Map } from "../battlefield/map/map.js";
import type { Seed } from "../common/rng.js";
import type { Definition as ScheduleDefinition } from "./schedule/definition.js";
import type { Input as CardInput } from "./deployment/deck/card/initialize.js";
import type { Policy as CardPolicy } from "./deployment/deck/card/card.js";
import type { Definition as UnitDefinition } from "../unit/unit.js";
import { initialize as initializeUnit, type Input as UnitInput } from "../unit/initialize.js";
import type { Definitions as CapabilityDefinitions } from "../unit/capability/catalog.js";
import { initialize as initializeSchedule } from "./schedule/state.js";
import { add as addUnit } from "../unit/operations.js";
import {
    initialize as initializeDeployment,
    type Definition as DeploymentDefinition,
} from "./deployment/deployment.js";
import * as cards from "./deployment/deck/card/index.js";
import { initialize as initializeStatistics } from "./statistics.js";
import { initialize as initializeLifePoints } from "./life-points.js";

declare const checked: unique symbol;

export type InitialCard = CardInput<any> & {
    readonly [checked]: "CARD";
};

export interface InitialEffect {
    readonly definition: EffectDefinition<any, null> | StackEffectDefinition<any, null>;
    readonly resistable: boolean;
    readonly durable: boolean;
    readonly expiration: Expiration;
    readonly enabled: boolean;
    readonly [checked]: "EFFECT";
}

export type InitialUnit = UnitInput<UnitDefinition & Partial<CapabilityDefinitions>> & {
    readonly [checked]: "UNIT";
};

export interface Input extends Definition {
    readonly deployment: DeploymentDefinition;
    readonly map: Map;
    readonly schedule: ScheduleDefinition;
    readonly lifePoints: {
        readonly balance: number;
        readonly temporary: number;
    };
    readonly initialCards: readonly InitialCard[];
    readonly initialEffects: readonly InitialEffect[];
    readonly initialUnits: readonly InitialUnit[];
    readonly rngState: Seed;
}

export function initialCard<S extends object, P extends CardPolicy>(
    input: CardInput<S, P>,
): InitialCard {
    return input as unknown as InitialCard;
}

export function initialEffect<S extends object>(input: {
    readonly definition: EffectDefinition<S, null> | StackEffectDefinition<S, null>;
    readonly resistable: boolean;
    readonly durable: boolean;
    readonly expiration: Expiration;
    readonly enabled: boolean;
}): InitialEffect {
    return input as InitialEffect;
}

export function initialUnit<D extends UnitDefinition & Partial<CapabilityDefinitions>>(
    input: UnitInput<D>,
): InitialUnit {
    return input as unknown as InitialUnit;
}

export function initialize(input: Input): State {
    const { pushMultiplier } = input;
    assertNonnegativeNumber(input.moveMultiplier, "moveMultiplier");
    assertNonnegativeNumber(pushMultiplier, "pushMultiplier");
    assert(
        Number.isInteger(input.rngState) && input.rngState >= 0 && input.rngState < 2 ** 32,
        "battle RNG state must be an unsigned 32-bit integer",
        RangeError,
    );

    let total = 0;

    for (const wave of input.schedule.waves) {
        for (const fragment of wave.fragments) {
            for (const entry of fragment.entries) {
                if (!("execute" in entry) && entry.statistics !== null) {
                    total += 1;
                }
            }
        }
    }

    const battlefield = createBattlefield(input.map);
    let state = createBattleState(
        battlefield,
        initializeDeployment(input.deployment),
        {
            rngState: input.rngState,
            nextUnitId: 0,
            nextProjectileId: 0,
            nextEffectId: 0,
        },
        0,
        initializeSchedule(input.schedule),
        {
            moveMultiplier: input.moveMultiplier,
            pushMultiplier,
        },
        initializeStatistics(total),
        initializeLifePoints(input.lifePoints.balance, input.lifePoints.temporary),
    );

    for (const card of input.initialCards) {
        const initialized = cards.initialize(state, card);
        state = cards.add(initialized.state, initialized.value);
    }

    for (const effect of input.initialEffects) {
        state = install(state, null, effect.definition as EffectDefinition<any, null>, {
            source: null,
            scopes: [],
            resistable: effect.resistable,
            durable: effect.durable,
            expiration: effect.expiration,
            enabled: effect.enabled,
        }).state;
    }

    for (const unit of input.initialUnits) {
        const initialized = initializeUnit(state, unit);
        state = addUnit(initialized.state, initialized.value);
    }

    return state;
}
