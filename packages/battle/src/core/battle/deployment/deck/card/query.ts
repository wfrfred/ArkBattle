import { resolveEntries } from "../../../../common/contribution.js";
import { allows } from "../../../../restriction.js";
import type { Ref } from "../../../../ref.js";
import type { TilePosition } from "../../../../geometry/coordinate.js";
import { DIRECTIONS, type Direction } from "../../../../geometry/direction.js";
import { canPlace } from "../../../../unit/capability/deployable/query.js";
import type { Unit } from "../../../../unit/unit.js";
import { get as getTile } from "../../../../battlefield/map/map.js";
import type { State as BattleState } from "../../../state.js";
import type { Card, Owner } from "./card.js";
import type { DeploymentBehavior } from "./definition.js";
import { resolveCost } from "./dp/query.js";
import { allowsSelection, type SelectionContext } from "./restriction.js";
import { hasSupply, resolveActiveLimit } from "./supply/query.js";
import { validateRequest, type DeployRequest, type Quote } from "./request.js";
import { canPay } from "../../dp/query.js";
import { remaining } from "../../slot/query.js";

function isInUse(self: Card): boolean {
    return self.policy === "UNIQUE" && self.units.length > 0;
}

function canSelect(battle: BattleState, self: Card, purpose: SelectionContext["purpose"]): boolean {
    return hasSupply(self) && !isInUse(self) && allowsSelection(battle, self, purpose);
}

export function isEligible(battle: BattleState, self: Card): boolean {
    return canSelect(battle, self, "ELIGIBLE");
}

export function isListed(battle: BattleState, self: Card): boolean {
    return canSelect(battle, self, "LISTED");
}

export function isInHand(battle: BattleState, self: Card): boolean {
    return canSelect(battle, self, "IN_HAND");
}

export function resolveDeployment(self: Card): DeploymentBehavior {
    return resolveEntries(self.deploymentContributions)[0]?.value ?? self.definition.deployment;
}

export function admittedCard(battle: BattleState, request: DeployRequest): Card | undefined {
    validateRequest(request);

    if (getTile(battle.battlefield.map, request.tilePosition) === undefined) {
        return undefined;
    }

    const self = request.card.get(battle);
    if (
        self === undefined ||
        !allowsSelection(battle, self, "IN_HAND") ||
        !allows(battle, { request }, self.deploymentRestrictions)
    ) {
        return undefined;
    }

    return self;
}

export function authorized(
    battle: BattleState,
    request: DeployRequest,
): DeploymentBehavior | undefined {
    const self = admittedCard(battle, request);
    if (self === undefined) {
        return undefined;
    }

    const deployment = resolveDeployment(self);

    return deployment.canDeploy(battle, request) ? deployment : undefined;
}

export function canDeploy(battle: BattleState, request: DeployRequest): boolean {
    return authorized(battle, request) !== undefined;
}

const choices = [null, ...DIRECTIONS];

export function positions(battle: BattleState, reference: Ref<Card>): readonly TilePosition[] {
    if (reference.get(battle) === undefined) {
        return [];
    }

    const result: TilePosition[] = [];
    const { rows, columns } = battle.battlefield.map;

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const tilePosition: TilePosition = [column, row];
            if (
                choices.some((direction) =>
                    canDeploy(battle, { card: reference, tilePosition, direction, quote: null }),
                )
            ) {
                result.push(tilePosition);
            }
        }
    }

    return result;
}

export function directions(
    battle: BattleState,
    reference: Ref<Card>,
    tilePosition: TilePosition,
): readonly (Direction | null)[] {
    return choices.filter((direction) =>
        canDeploy(battle, { card: reference, tilePosition, direction, quote: null }),
    );
}

export function defaultQuote(self: Card, cost: number): Quote {
    return { dp: cost, stock: self.definition.supply.consumption, slots: self.definition.slot };
}

export function canPlaceUnit(battle: BattleState, request: DeployRequest): boolean {
    const self = request.card.get(battle)!;
    const quote = request.quote ?? defaultQuote(self, resolveCost(battle, self));

    if (
        self.supply.stock < quote.stock ||
        (quote.dp !== null && !canPay(self.deployment.get(battle)!.dp, quote.dp))
    ) {
        return false;
    }

    const available = remaining(battle, self.deployment);
    const limit = resolveActiveLimit(self);
    if (
        (available !== null && quote.slots > available) ||
        (limit !== null && self.units.length >= limit)
    ) {
        return false;
    }

    const owner = activeOwner(battle, self.owner);

    return canPlace(
        battle.battlefield,
        self.unitDefinition,
        { tile: request.tilePosition, direction: request.direction },
        owner?.get(battle) ?? null,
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
