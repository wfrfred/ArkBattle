import { replace as replaceDeployment } from "../../deployment.js";
import { setOwnership } from "../../../../unit/capability/classification/ownership.js";
import type { Ref } from "../../../../common/ref.js";
import { replaceIn } from "../../../../common/object.js";
import type { State as BattleState, Result } from "../../../state.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Deployable } from "../../../../unit/capability/deployable/capability.js";
import { ref as unitRef } from "../../../../unit/query.js";
import { removed } from "../../../../unit/hook.js";
import { setDeployment } from "../../../../unit/capability/deployable/operations.js";
import { enter } from "../../../../unit/operations.js";
import { initialize as initializeUnit } from "../../../../unit/initialize.js";
import { Tile } from "../../../../geometry/coordinate.js";
import { Hooks } from "../../../../hook.js";
import { replace } from "../operations.js";
import type { Card } from "./card.js";
import type { DeploymentBehavior } from "./definition.js";
import { resolveBaseCost, resolveCost, resolveIncrease } from "./dp/query.js";
import { consume, enqueue, recharge, setCooldown } from "./supply/operations.js";
import { isReady, resolveCooldown } from "./supply/query.js";
import type { DeployRequest } from "./request.js";
import { admittedCard, authorized, canPlaceUnit, defaultQuote } from "./query.js";
import { dispatchBeforeDeploy, dispatchTick, unitInitHooks } from "./hook.js";
import { registerUnit } from "./unit.js";
import * as dp from "../../dp/operations.js";
import * as slot from "../../slot/operations.js";

export function setState<T extends Card>(
    battle: BattleState,
    reference: Ref<T>,
    state: NoInfer<T["state"]>,
): BattleState {
    const self = reference.get(battle)!;

    return state === self.state ? battle : replace(battle, { ...self, state });
}

export function deploy(battle: BattleState, request: DeployRequest): BattleState {
    const deployment = authorized(battle, request);

    return deployment === undefined ? battle : deployment.deploy(battle, request);
}

export function draw(battle: BattleState, reference: Ref<Card>, count: number): BattleState {
    const self = reference.get(battle)!;
    const next = consume(self, count);

    return replace(
        battle,
        self.policy === "DEFAULT" ? setCooldown(next, resolveCooldown(self)) : next,
    );
}

/** Base for manual behaviors that supply their own availability and quote. */
export const unitDeployment: DeploymentBehavior = {
    canDeploy: canPlaceUnit,
    deploy: (battle, request) => placeUnit(battle, request).state,
};

export const standardDeployment: DeploymentBehavior = {
    canDeploy: (battle, request) =>
        isReady(request.card.get(battle)!) && canPlaceUnit(battle, request),
    deploy: unitDeployment.deploy,
};

export function deployUnit(
    battle: BattleState,
    request: DeployRequest,
): Result<Ref<Unit & Deployable> | null> {
    return checkedPlacement(battle, request, standardDeployment.canDeploy);
}

export function redeployUnit(
    battle: BattleState,
    request: DeployRequest,
): Result<Ref<Unit & Deployable> | null> {
    return checkedPlacement(battle, request, unitDeployment.canDeploy);
}

function checkedPlacement(
    battle: BattleState,
    request: DeployRequest,
    canPlace: DeploymentBehavior["canDeploy"],
): Result<Ref<Unit & Deployable> | null> {
    if (admittedCard(battle, request) === undefined || !canPlace(battle, request)) {
        return { state: battle, value: null };
    }

    return placeUnit(battle, request);
}

function placeUnit(battle: BattleState, request: DeployRequest): Result<Ref<Unit & Deployable>> {
    const self = request.card.get(battle)!;
    // beforeDeploy may consume the last use and revoke its registration.
    const snapshot = self.hooks.get(unitInitHooks);
    const cost = resolveCost(battle, self);
    const baseCost = resolveBaseCost(self);
    const quote = request.quote ?? defaultQuote(self, cost);
    if (quote.dp !== null) {
        battle = dp.pay(battle, self.deployment, quote.dp).state;
    }

    battle = slot.occupy(battle, self.deployment, quote.slots);
    battle = draw(battle, request.card, quote.stock);
    const prepared = dispatchBeforeDeploy(battle, request, {
        definition: self.unitDefinition,
        position: Tile.center(request.tilePosition),
        initial: {
            facing: { direction: request.direction === "LEFT" ? "LEFT" : "RIGHT" },
            occupancy: {
                tile: request.tilePosition,
                direction: request.direction,
            },
        },
        hooks: Hooks.empty(),
    });
    const card = request.card;
    const initialized = initializeUnit(prepared.state, {
        ...prepared.value,
        hooks: prepared.value.hooks.set(removed, {
            id: "@card/settle-departure",
            priority: 0,
            invoke: (current, departure) => {
                const departingUnit = unitRef(departure.unit);
                const cardAtDeparture = card.get(current)!;
                let detachedCard = replaceIn(
                    cardAtDeparture,
                    ["units"],
                    cardAtDeparture.units.filter((candidate) => candidate !== departingUnit),
                );
                const { reason } = departure;
                if (reason === "RETREAT" || reason === "DEATH" || reason === "REDEPLOY_EXTERNAL") {
                    detachedCard = recycle(detachedCard);
                }

                return { state: replace(current, detachedCard), value: undefined };
            },
        }),
    });
    const unit = setDeployment(setOwnership(initialized.value, self.deployment), {
        card: request.card,
        cost,
        baseCost,
        slots: quote.slots,
    });
    const reference = unitRef(unit);
    battle = initialized.state;
    const latestCard = request.card.get(battle)!;
    battle = replace(battle, replaceIn(latestCard, ["units"], [...latestCard.units, reference]));
    const account = self.deployment.get(battle)!;
    const history = [...account.history, { card, unit: reference }];
    battle = replaceDeployment(battle, replaceIn(account, ["history"], history));
    battle = registerUnit(battle, unit, snapshot);
    battle = enter(battle, reference);

    return { state: battle, value: reference };
}

export function recycle(card: Card): Card {
    switch (card.policy) {
        case "DEFAULT":
            return card;

        case "UNIQUE":
            if (resolveIncrease(card)) {
                card = replaceIn(card, ["dp", "stage"], card.dp.stage + 1);
            }

            return setCooldown(recharge(card, 1), resolveCooldown(card));

        case "QUEUED":
            return enqueue(card);
    }
}

export function advance(battle: BattleState, reference: Ref<Card>): BattleState {
    const card = reference.get(battle)!;
    let next = card;

    if (!card.supply.paused) {
        const cooldown = Math.max(0, card.supply.cooldown - 1);
        if (cooldown === 0 && card.policy === "QUEUED" && card.supply.pending > 0) {
            const pending = card.supply.pending - 1;
            next = {
                ...card,
                supply: {
                    ...card.supply,
                    stock: card.supply.stock + 1,
                    pending,
                    cooldown: pending === 0 ? 0 : resolveCooldown(card),
                },
            };
        } else {
            next = replaceIn(card, ["supply", "cooldown"], cooldown);
        }
    }

    battle = replace(battle, next);
    battle = dispatchTick(battle, next);

    const onTick = next.definition.onTick as
        ((battle: BattleState, self: Card) => BattleState) | undefined;

    return onTick?.(battle, reference.get(battle)!) ?? battle;
}
