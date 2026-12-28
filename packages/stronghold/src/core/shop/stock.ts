import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { MatchState, Result } from "../match.js";
import type { PlayerState } from "../player.js";
import * as pool from "../pool/index.js";
import {
    consumeBenefits,
    locateOffer,
    stockOffers,
    type Offer,
    type OfferId,
    type Product,
    type ShopState,
    type StockItem,
} from "./shop.js";
import {
    afterPick,
    candidatesForSlot,
    outstanding,
    resolveRequirements,
    type RefreshRequirement,
    type StockPlan,
    type StockRow,
} from "./requirements.js";

export interface StockTarget {
    readonly index: number;
    readonly type: Product["type"];
}

export function planStock(
    match: MatchState,
    player: Ref<PlayerState>,
    shop: ShopState,
    targets: readonly StockTarget[],
    requirements: readonly RefreshRequirement[],
    automatic: boolean,
): StockPlan | null {
    const { operatorPrices, equipmentPrices } = shop.definition;
    const rows: StockRow[] = [];
    const operators: number[] = [];
    const equipment: number[] = [];

    for (const target of targets) {
        (target.type === "OPERATOR" ? operators : equipment).push(target.index);
    }

    if (operators.length) {
        rows.push({
            slots: operators,
            candidates: pool
                .operators(match, player)
                .filter(
                    ({ definition }) =>
                        definition.tier <= shop.level + 1 && operatorPrices.has(definition),
                ),
        });
    }

    if (equipment.length) {
        rows.push({
            slots: equipment,
            candidates: pool
                .equipment(match)
                .filter(
                    ({ definition }) =>
                        definition.tier <= shop.level && equipmentPrices.has(definition),
                ),
        });
    }

    return resolveRequirements(shop, rows, requirements, automatic);
}

export function drawStock(
    match: MatchState,
    player: Ref<PlayerState>,
    plan: StockPlan,
): Result<{ readonly shop: ShopState; readonly offers: readonly Offer[] }> {
    const { shop, rows, rules, required } = plan;
    const items: StockItem[] = [];
    let needs = required;
    let preferences = rules.map((rule) => (rule.type === "PREFER" ? rule.count : 0));

    for (const [index, initial] of rows.entries()) {
        let row = initial;

        while (row.slots.length) {
            const constrained = needs.some(Boolean) || preferences.some(Boolean);
            const candidates = constrained
                ? candidatesForSlot(plan, row, rows.slice(index + 1), needs, preferences)
                : row.candidates.filter(({ definition }) => definition.tier <= shop.level);
            const selected = pool.draw(
                match,
                player,
                candidates,
                constrained ? 1 : row.slots.length,
            );
            match = selected.state;

            for (const [slot, definition] of selected.value.entries()) {
                const price =
                    definition.type === "OPERATOR"
                        ? shop.definition.operatorPrices.get(definition)!
                        : shop.definition.equipmentPrices.get(definition)!;

                items.push({
                    index: row.slots[slot]!,
                    offer: { definition, price, frozen: false },
                });
            }

            const [chosen] = selected.value;
            if (!constrained || !chosen) {
                break;
            }

            needs = outstanding(rules, needs, chosen);
            preferences = outstanding(rules, preferences, chosen);
            row = afterPick(row, chosen);
        }
    }

    const benefits = rules.flatMap((rule, i) => {
        if (
            !items.length ||
            rule.benefit === null ||
            (rule.type === "GUARANTEE" && !required[i]) ||
            (rule.type === "PREFER" && preferences[i] === rule.count)
        ) {
            return [];
        }

        return [rule.benefit];
    });

    return { state: match, value: stockOffers(consumeBenefits(shop, benefits), items) };
}

export function rerollOffer(
    match: MatchState,
    player: Ref<PlayerState>,
    offerId: OfferId,
    requirements: readonly RefreshRequirement[],
): MatchState {
    const self = player.get(match);
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const { shop } = self;
    const found = locateOffer(shop, offerId);
    if (!found) {
        return match;
    }

    const target = { index: found.index, type: found.offer.definition.type };
    const plan = planStock(match, player, shop, [target], requirements, false);
    if (!plan) {
        return match;
    }

    const { state, value } = drawStock(match, player, plan);

    return replaceIn(state, ["players", player.index, "shop"], value.shop);
}
