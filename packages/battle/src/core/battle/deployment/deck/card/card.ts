import type { Deployment } from "../../deployment.js";
import type { Ownership } from "../../../../unit/capability/classification/ownership.js";
import { set, remove } from "../../../../common/collection/entries.js";
import { replaceIn } from "../../../../common/object.js";
import type { State as BattleState } from "../../../state.js";
import { replace } from "../operations.js";
import type { Config, Lifetime } from "../../../../lifetime/index.js";
import type { Definition as BaseDefinition, Unit } from "../../../../unit/unit.js";
import type {
    Definition as DeployableDefinition,
    Deployable,
} from "../../../../unit/capability/deployable/capability.js";
import type { Definition as OccupancyDefinition } from "../../../../unit/capability/occupancy/capability.js";
import type { Contribution } from "../../../../common/contribution.js";
import type { Ref } from "../../../../common/ref.js";
import type { Hooks } from "../../../../hook.js";
import type { EraseCallbacks } from "../../../../common/callback.js";
import { assertFiniteNumber } from "../../../../common/assert.js";
import type { Definition, DeploymentBehavior } from "./definition.js";
import type * as dp from "./dp/index.js";
import type { DeploymentRestriction, Restrictions, SelectionRestriction } from "./restriction.js";
import type * as supply from "./supply/supply.js";

export type UnitDefinition = BaseDefinition &
    Ownership["definition"] & {
        readonly deployable: DeployableDefinition;
        readonly occupancy: OccupancyDefinition;
        readonly locomotion?: never;
        readonly route?: never;
    };

export type Policy = "DEFAULT" | "UNIQUE" | "QUEUED";

export type Owner =
    | { readonly type: "CARD"; readonly reference: Ref<Card> }
    | { readonly type: "UNIT"; readonly reference: Ref<Unit> };

type RuntimeDefinition<D extends Pick<Definition, "acceptsUnitPlacement">> = EraseCallbacks<
    Omit<D, "acceptsUnitPlacement">
> &
    Pick<D, "acceptsUnitPlacement">;

export type Card<S extends object = object, P extends Policy = Policy> = {
    readonly deployment: Ref<Deployment>;
    readonly owner: Owner | null;
    readonly state: S;
    readonly deploymentContributions: readonly Contribution<DeploymentBehavior>[];
    readonly policy: P;
    readonly config: Config<Card, never>;
    readonly units: readonly Ref<Unit & Deployable>[];
} & {
    [K in Policy]: Lifetime & {
        readonly policy: K;
        readonly definition: RuntimeDefinition<Definition<S, K>>;
        readonly dp: dp.State<K>;
        readonly supply: supply.State<K>;
        readonly unitDefinition: UnitDefinition;
        readonly hooks: Hooks;
    };
}[P] &
    Restrictions;

export { ref } from "../../../../common/ref.js";

export function setDeploymentRestriction(
    battle: BattleState,
    reference: Ref<Card>,
    entry: Contribution<DeploymentRestriction>,
): BattleState {
    const self = reference.get(battle)!;
    const next = replaceIn(
        self,
        ["deploymentRestrictions"],
        set(self.deploymentRestrictions, entry),
    );

    return next === self ? battle : replace(battle, next);
}

export function removeDeploymentRestriction(
    battle: BattleState,
    reference: Ref<Card>,
    id: string,
): BattleState {
    const self = reference.get(battle)!;
    const next = replaceIn(
        self,
        ["deploymentRestrictions"],
        remove(self.deploymentRestrictions, id),
    );

    return next === self ? battle : replace(battle, next);
}

export function setSelectionRestriction(
    battle: BattleState,
    reference: Ref<Card>,
    entry: Contribution<SelectionRestriction>,
): BattleState {
    const self = reference.get(battle)!;
    const next = replaceIn(self, ["selectionRestrictions"], set(self.selectionRestrictions, entry));

    return next === self ? battle : replace(battle, next);
}

export function removeSelectionRestriction(
    battle: BattleState,
    reference: Ref<Card>,
    id: string,
): BattleState {
    const self = reference.get(battle)!;
    const next = replaceIn(self, ["selectionRestrictions"], remove(self.selectionRestrictions, id));

    return next === self ? battle : replace(battle, next);
}

export function setDeploymentContribution(
    battle: BattleState,
    reference: Ref<Card>,
    id: string,
    priority: number,
    value: DeploymentBehavior,
): BattleState {
    assertFiniteNumber(priority, "deployment priority");
    const self = reference.get(battle)!;
    const group = { id: "@card/deployment", priority };
    const entries = set(self.deploymentContributions, { id, group, value });

    return replace(battle, replaceIn(self, ["deploymentContributions"], entries));
}

export function removeDeploymentContribution(
    battle: BattleState,
    reference: Ref<Card>,
    id: string,
): BattleState {
    const self = reference.get(battle)!;
    const next = replaceIn(
        self,
        ["deploymentContributions"],
        remove(self.deploymentContributions, id),
    );

    return next === self ? battle : replace(battle, next);
}
