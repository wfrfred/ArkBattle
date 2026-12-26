import { createBattleState, type Definition, type State } from "./state.js";
import {
    install,
    type Definition as EffectDefinition,
    type StackDefinition as StackEffectDefinition,
    type HostRef,
    type Initial as EffectInitial,
    type StackInitial,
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
import { setOwnership, type Ownership } from "../unit/capability/classification/ownership.js";
import type { Definitions as CapabilityDefinitions } from "../unit/capability/catalog.js";
import { initialize as initializeSchedule } from "./schedule/state.js";
import { add as addUnit } from "../unit/operations.js";
import {
    initialize as initializeDeployment,
    type Definition as DeploymentDefinition,
    type Deployment,
} from "./deployment/deployment.js";
import * as cards from "./deployment/deck/card/index.js";
import { initialize as initializeStatistics } from "./statistics.js";
import { initialize as initializeLifePoints } from "./life-points.js";

declare const checked: unique symbol;

export type InitialCard = CardInput<any> & {
    readonly [checked]: "CARD";
};

type EffectInput<S extends object, H extends Deployment | null> =
    | (Omit<EffectInitial, "source" | "scopes"> & { readonly definition: EffectDefinition<S, H> })
    | (Omit<StackInitial, "source" | "scopes"> & {
          readonly definition: StackEffectDefinition<S, H>;
      });

export type InitialEffect = EffectInput<any, null> & {
    readonly [checked]: "EFFECT";
};

export type InitialDeploymentEffect = EffectInput<any, Deployment> & {
    readonly [checked]: "DEPLOYMENT_EFFECT";
};

export type InitialUnit = UnitInput<UnitDefinition & Partial<CapabilityDefinitions>> & {
    readonly [checked]: "UNIT";
};

export type InitialDeploymentUnit = InitialUnit & Pick<Ownership, "definition">;

export interface DeploymentInput extends DeploymentDefinition {
    readonly initialCards: readonly {
        readonly card: InitialCard;
        readonly associatedCards: readonly InitialCard[];
    }[];
    readonly initialEffects: readonly InitialDeploymentEffect[];
    readonly initialUnits: readonly InitialDeploymentUnit[];
}

export interface Input extends Definition {
    readonly deployments: readonly DeploymentInput[];
    readonly map: Map;
    readonly schedule: ScheduleDefinition;
    readonly lifePoints: {
        readonly balance: number;
        readonly temporary: number;
    };
    readonly initialEffects: readonly InitialEffect[];
    readonly initialUnits: readonly InitialUnit[];
    readonly rngState: Seed;
}

export function initialCard<S extends object, P extends CardPolicy>(
    input: CardInput<S, P>,
): InitialCard {
    return input as unknown as InitialCard;
}

export function initialEffect<S extends object>(input: EffectInput<S, null>): InitialEffect {
    return input as InitialEffect;
}

export function initialDeploymentEffect<S extends object>(
    input: EffectInput<S, Deployment>,
): InitialDeploymentEffect {
    return input as InitialDeploymentEffect;
}

export function initialUnit<D extends UnitDefinition & Partial<CapabilityDefinitions>>(
    input: UnitInput<D>,
): InitialUnit & { readonly definition: D } {
    return input as InitialUnit & { readonly definition: D };
}

function installEffects<H extends Deployment | null>(
    battle: State,
    host: HostRef<H>,
    effects: readonly EffectInput<any, H>[],
): State {
    for (const { definition, stackCount, ...initial } of effects) {
        const common = { ...initial, source: null, scopes: [] };
        battle =
            stackCount === undefined
                ? install(battle, host, definition, common).state
                : install(battle, host, definition, { ...common, stackCount }).state;
    }

    return battle;
}

export function initialize(input: Input): State {
    const { pushMultiplier } = input;
    assert(input.deployments.length > 0, "battle requires at least one deployment", RangeError);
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

    const deployments = input.deployments.map((definition) => {
        const initialized = initializeDeployment(state, definition);
        state = initialized.state;

        return { reference: initialized.value, definition };
    });

    const associations: { owner: cards.Card; inputs: readonly InitialCard[] }[] = [];

    for (const { reference, definition } of deployments) {
        for (const { card, associatedCards } of definition.initialCards) {
            const initialized = cards.initialize(state, reference, card);
            state = cards.add(initialized.state, initialized.value);

            if (associatedCards.length > 0) {
                associations.push({ owner: initialized.value, inputs: associatedCards });
            }
        }
    }

    for (const { owner, inputs } of associations) {
        for (const input of inputs) {
            const initialized = cards.initialize(state, owner.deployment, input, {
                type: "CARD",
                reference: cards.ref(owner),
            });
            state = cards.add(initialized.state, initialized.value);
        }
    }

    state = installEffects<null>(state, null, input.initialEffects);

    for (const { reference, definition } of deployments) {
        state = installEffects<Deployment>(state, reference, definition.initialEffects);
    }

    for (const unit of input.initialUnits) {
        const initialized = initializeUnit(state, unit);
        state = addUnit(initialized.state, initialized.value);
    }

    for (const { reference, definition } of deployments) {
        for (const unit of definition.initialUnits) {
            const initialized = initializeUnit(state, unit);
            state = addUnit(initialized.state, setOwnership(initialized.value, reference));
        }
    }

    return state;
}
