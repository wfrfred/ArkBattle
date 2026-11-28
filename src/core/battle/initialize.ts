import { createBattleState, type State } from "./state.js";
import { install, type Definition as EffectDefinition } from "../effect/index.js";
import { assert, assertNonnegativeNumber } from "../common/assert.js";
import { ref } from "../common/ref.js";
import { create as createBattlefield } from "../battlefield/state.js";
import type { Input } from "./contract.js";
import type { Definition as UnitDefinition } from "../unit/unit.js";
import type { Definitions as CapabilityDefinitions } from "../unit/capability/catalog.js";
import { initialize as initializeSchedule } from "./schedule/state.js";
import { initialize as initializeUnit } from "../unit/initialize.js";
import { add as addUnit } from "../unit/operations.js";
import { initialize as initializeDeployment } from "./deployment/deployment.js";
import * as cards from "./deployment/deck/card/index.js";
import {
    initialize as initializeStatistics,
    register as registerStatistics,
} from "./statistics.js";
import {
    initialize as initializeLifePoints,
    register as registerLifePoints,
} from "./life-points.js";

export function initialize<
    CardStates extends readonly object[],
    EffectStates extends readonly object[],
    UnitDefinitions extends readonly (UnitDefinition & Partial<CapabilityDefinitions>)[],
>(input: Input<CardStates, EffectStates, UnitDefinitions>): State;
export function initialize(input: Input<readonly any[], readonly any[]>): State {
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
        {
            rngState: input.rngState,
            nextUnitId: 0,
            nextProjectileId: 0,
            nextEffectId: 0,
        },
        0,
        initializeDeployment(input.deployment),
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
        state = install(
            state,
            null,
            effect.definition as EffectDefinition<object, null>,
            effect.initial,
        ).state;
    }

    for (const unit of input.initialUnits) {
        const initialized = initializeUnit(state, unit);
        const reference = ref(initialized.value);
        state =
            unit.statistics === null
                ? initialized.state
                : registerStatistics(initialized.state, reference, unit.statistics);
        state = registerLifePoints(state, reference, unit.lifePointLoss);
        state = addUnit(state, initialized.value);
    }

    return state;
}
