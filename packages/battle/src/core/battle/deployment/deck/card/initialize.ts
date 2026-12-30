import type { Deployment } from "../../deployment.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
} from "../../../../common/assert.js";
import { createRef, type Ref } from "../../../../ref.js";
import { validateRestrictions } from "../../../../restriction.js";
import type { State as BattleState, Result } from "../../../state.js";
import type { Card, Owner, Policy, UnitDefinition } from "./card.js";
import type { Definition } from "./definition.js";

const config: Card["config"] = {
    end: {
        dependencyEnd: null,
        prepare: (battle) => battle,
        finalize: (battle) => battle,
    },
};

export interface Input<S extends object = object, P extends Policy = Policy> {
    readonly definition: Definition<S, P>;
    readonly unitDefinition: UnitDefinition;
}

export function initialize<
    S extends object,
    const D extends Definition<S>,
    const U extends UnitDefinition,
>(
    battle: BattleState,
    deployment: Ref<Deployment>,
    {
        definition,
        unitDefinition,
    }: Input<S> & { readonly definition: D; readonly unitDefinition: U },
    owner: Owner | null = null,
): Result<Card<S, D["policy"]> & { readonly definition: D; readonly unitDefinition: U }> {
    const { dp, slot, policy, supply } = definition;
    const { stock, stockLimit, activeLimit, cooldown } = supply;

    assertNonnegativeNumber(dp.parameters.cost, "card cost");
    assertNonnegativeSafeInteger(cooldown, "card redeployment ticks");
    assertNonnegativeSafeInteger(slot, "card deployment slots");
    assertNonnegativeSafeInteger(stock, "card stock");
    assertNonnegativeSafeInteger(supply.consumption, "card stock consumption");

    if (stockLimit !== null) {
        assertNonnegativeSafeInteger(stockLimit, "card stock limit");
    }
    if (activeLimit !== null) {
        assertNonnegativeSafeInteger(activeLimit, "card active limit");
    }

    const pending = definition.policy === "QUEUED" ? definition.supply.pending : 0;
    assertNonnegativeSafeInteger(pending, "card pending recovery count");

    if (stockLimit !== null && stock + pending > stockLimit) {
        throw new RangeError("card stock exceeds the limit");
    }

    validateRestrictions(definition.deploymentRestrictions);
    validateRestrictions(definition.selectionRestrictions);

    const initialized = definition.initialize(battle);

    const value = {
        ref: createCardRef(deployment),
        deployment,
        owner,
        config,
        policy,
        definition,
        dp: {
            stage: 0,
            contributions: [],
            ...(policy === "UNIQUE" ? { increase: [] } : {}),
        },
        supply: {
            stock,
            cooldown: pending > 0 ? cooldown : 0,
            paused: false,
            stockLimit: [],
            activeLimit: [],
            redeployTime: [],
            ...(policy === "QUEUED" ? { pending } : {}),
        },
        unitDefinition,
        units: [],
        hooks: definition.hooks,
        deploymentContributions: [],
        deploymentRestrictions: definition.deploymentRestrictions,
        selectionRestrictions: definition.selectionRestrictions,
        state: initialized.value,
    };

    return {
        state: initialized.state,
        value: value as object as Card<S, D["policy"]> & {
            readonly definition: D;
            readonly unitDefinition: U;
        },
    };
}

function createCardRef(deployment: Ref<Deployment>): Ref<Card> {
    return createRef<Card>({}, function (battle) {
        return deployment.get(battle)?.deck.cards.get(this as Ref<Card>);
    });
}
