import type { Ref } from "../../../../common/ref.js";
import { replaceIn } from "../../../../common/object.js";
import type { State as BattleState, Result } from "../../../state.js";
import type { Unit } from "../../../../unit/unit.js";
import type { Deployable } from "../../../../unit/capability/deployable/capability.js";
import { ref as unitRef } from "../../../../unit/query.js";
import { removed } from "../../../../unit/hook.js";
import { setDeployment } from "../../../../unit/capability/deployable/operations.js";
import { add } from "../../../../unit/operations.js";
import { initialize as initializeUnit } from "../../../../unit/initialize.js";
import { Tile } from "../../../../geometry/coordinate.js";
import { Hooks } from "../../../../hook.js";
import { replace } from "../operations.js";
import type { Card } from "./card.js";
import { resolveBaseCost, resolveCost, resolveIncrease } from "./dp/query.js";
import { consume, enqueue, recharge, setCooldown } from "./supply/operations.js";
import { resolveCooldown } from "./supply/query.js";
import type { DeployRequest } from "./request.js";
import { canDeployRequest } from "./query.js";
import { dispatch as prepareDeployment } from "./hook.js";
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

export function deploy(
    battle: BattleState,
    request: DeployRequest,
): Result<Ref<Unit & Deployable> | null> {
    return executeDeployment(battle, request, true);
}

export function deployForRedeployment(
    battle: BattleState,
    request: DeployRequest,
): Result<Ref<Unit & Deployable> | null> {
    return executeDeployment(battle, request, false);
}

function executeDeployment(
    battle: BattleState,
    request: DeployRequest,
    requireMembership: boolean,
): Result<Ref<Unit & Deployable> | null> {
    if (!canDeployRequest(battle, request, requireMembership)) {
        return { state: battle, value: null };
    }

    const self = request.card.get(battle)!;
    const cost = resolveCost(battle, self);
    const baseCost = resolveBaseCost(self);
    const quote = request.quote ?? {
        dp: cost,
        stock: self.definition.supply.consumption,
        slots: self.definition.slot,
    };
    if (quote.dp !== null) {
        battle = dp.pay(battle, quote.dp).state;
    }

    battle = slot.occupy(battle, quote.slots);
    let consumedCard = consume(self, quote.stock);
    if (self.policy === "DEFAULT") {
        consumedCard = setCooldown(consumedCard, resolveCooldown(self));
    }

    battle = replace(battle, consumedCard);
    const prepared = prepareDeployment(battle, request, {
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
    const unit = setDeployment(initialized.value, {
        card: request.card,
        cost,
        baseCost,
        slots: quote.slots,
    });
    const reference = unitRef(unit);
    battle = initialized.state;
    const latestCard = request.card.get(battle)!;
    battle = replace(battle, replaceIn(latestCard, ["units"], [...latestCard.units, reference]));
    battle = replaceIn(
        battle,
        ["deployment", "history"],
        [...battle.deployment.history, { card: request.card, unit: reference }],
    );
    battle = add(battle, unit);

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

    const onTick = next.definition.onTick as
        ((battle: BattleState, self: Card) => BattleState) | undefined;

    return onTick?.(battle, next) ?? battle;
}
