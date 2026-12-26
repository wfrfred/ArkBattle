import type { State as BattleState } from "../../../core/battle/index.js";
import type { Contribution } from "../../../core/common/contribution.js";
import type { Ref } from "../../../core/common/ref.js";
import { cardForUnit } from "../../../core/battle/deployment/index.js";
import {
    all,
    type Card,
    type Owner,
    type SelectionRestriction,
} from "../../../core/battle/deployment/deck/card/index.js";
import {
    deploymentOf,
    setOwnership,
    type Ownership,
} from "../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../core/unit/capability/deployable/index.js";
import type { Unit } from "../../../core/unit/index.js";

export type { Owner } from "../../../core/battle/deployment/deck/card/index.js";

export function ownerOf(battle: BattleState, host: Ref<Unit>): Owner {
    const unit = host.get(battle);
    const reference =
        unit && hasDeployable(unit) ? unit.deployable.card : cardForUnit(battle, host);

    return reference === null ? { type: "UNIT", reference: host } : { type: "CARD", reference };
}

export function ownerDeployment(battle: BattleState, owner: Owner) {
    if (owner.type === "CARD") {
        return owner.reference.get(battle)?.deployment ?? null;
    }

    const unit = owner.reference.get(battle);

    return unit === undefined ? null : deploymentOf(unit);
}

export function inheritOwnership<U extends Unit & Ownership>(unit: U, source: Unit | undefined): U {
    const deployment = source === undefined ? null : deploymentOf(source);

    return deployment === null ? unit : setOwnership(unit, deployment);
}

export function associatedCard(
    battle: BattleState,
    owner: Owner,
    tokenId: string,
): Card | undefined {
    const deployment = ownerDeployment(battle, owner);

    return deployment === null
        ? undefined
        : all(battle, deployment).find(
              (card) =>
                  card.owner?.reference === owner.reference && card.unitDefinition.id === tokenId,
          );
}

export function activeOwner(battle: BattleState, owner: Owner | null): Ref<Unit> | undefined {
    if (owner === null) {
        return undefined;
    }
    if (owner.type === "UNIT") {
        return owner.reference.get(battle)?.lifecycle === "ACTIVE" ? owner.reference : undefined;
    }

    return owner.reference
        .get(battle)
        ?.units.find((unit) => unit.get(battle)?.lifecycle === "ACTIVE");
}

export function summonOwner(battle: BattleState, unit: Unit): Owner | null {
    return hasDeployable(unit) ? (unit.deployable.card?.get(battle)?.owner ?? null) : null;
}

export function summoner(battle: BattleState, unit: Unit): Ref<Unit> | undefined {
    return activeOwner(battle, summonOwner(battle, unit));
}

export const requireActiveOwner: Contribution<SelectionRestriction> = {
    id: "summon/active-owner",
    group: null,
    value: { allows: (battle, { self }) => activeOwner(battle, self.owner) !== undefined },
};
