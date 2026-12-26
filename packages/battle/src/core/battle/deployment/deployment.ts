import type * as card from "./deck/card/card.js";
import * as deck from "./deck/deck.js";
import * as dp from "./dp/dp.js";
import * as slot from "./slot/slot.js";
import { replaceIn } from "../../common/object.js";
import { createRef, ref, type Ref } from "../../common/ref.js";
import type { Config, Lifetime } from "../../lifetime/index.js";
import { register } from "../../lifetime/operations.js";
import type { Unit } from "../../unit/unit.js";
import type { Deployable } from "../../unit/capability/deployable/capability.js";
import type { Result, State as BattleState } from "../state.js";

export interface Definition extends deck.Definition {
    readonly id: string;
    readonly dp: dp.Definition;
    readonly slot: slot.Definition;
}

export interface DeploymentRecord {
    readonly card: Ref<card.Card>;
    readonly unit: Ref<Unit & Deployable>;
}

export interface Deployment extends Lifetime<{ readonly id: string }> {
    readonly config: Config<Deployment, never>;
    readonly deck: deck.State;
    readonly dp: dp.State;
    readonly slot: slot.State;
    readonly history: readonly DeploymentRecord[];
}

const config: Deployment["config"] = {
    end: {
        dependencyEnd: null,
        prepare: (battle) => battle,
        finalize: (battle) => battle,
    },
};

export function initialize(battle: BattleState, definition: Definition): Result<Ref<Deployment>> {
    const { id } = definition;
    if (id.length === 0 || battle.deployments.keys().some((entry) => entry.id === id)) {
        throw new RangeError("deployment ids must be nonempty and unique");
    }

    const reference = createRef<Deployment>({ id }, getDeployment);
    const self: Deployment = {
        ref: reference,
        config,
        deck: deck.initialize(definition),
        dp: dp.initialize(definition.dp),
        slot: slot.initialize(definition.slot),
        history: [],
    };

    battle = replaceIn(battle, ["deployments"], battle.deployments.add(reference, self));

    return { state: register(battle, reference, []), value: reference };
}

function getDeployment(this: object, battle: BattleState): Deployment | undefined {
    return battle.deployments.get(this as Ref<Deployment>);
}

export function replace(battle: BattleState, self: Deployment): BattleState {
    return replaceIn(battle, ["deployments"], battle.deployments.replace(ref(self), self));
}
