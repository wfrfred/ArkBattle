import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { weighted, type Seed } from "arkbattle/core/common/rng.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { availableEquipment, availableOperators } from "../pool/index.js";
import {
    canUseBenefit,
    consumeBenefits,
    locateOffer,
    stockOffers,
    type Offer,
    type OfferId,
    type Product,
    type ShopState,
    type StockItem,
} from "./shop.js";

export type RefreshTerm = {
    readonly id: string;
    readonly benefit: string | null;
} & (
    | { readonly type: "GUARANTEE"; readonly count: number; readonly allowNextTier: boolean }
    | { readonly type: "PREFER"; readonly count: number }
    | { readonly type: "FILTER" }
);

export type RefreshRequirement = RefreshTerm & {
    readonly matches: (product: Product) => boolean;
};

function term(rule: RefreshRequirement): RefreshTerm {
    const { id, benefit, type } = rule;

    switch (type) {
        case "FILTER":
            return { id, benefit, type };

        case "PREFER":
            return { id, benefit, type, count: rule.count };

        case "GUARANTEE":
            return { id, benefit, type, count: rule.count, allowNextTier: rule.allowNextTier };
    }
}

interface Listing {
    readonly product: Product;
    readonly price: number;
    readonly weight: number;
    readonly aboveLevel: boolean;
}

interface Candidate extends Listing {
    readonly hits: readonly boolean[];
}

export interface StockTarget {
    readonly index: number;
    readonly type: Product["type"];
}

function listings(
    match: MatchState,
    player: PlayerIndex,
    shop: ShopState,
    targets: readonly StockTarget[],
): Listing[] {
    const {
        level,
        definition: { operatorPrices, equipmentPrices },
    } = shop;
    const items: Listing[] = [];

    if (targets.some(({ type }) => type === "OPERATOR")) {
        for (const { definition, remaining } of availableOperators(match, player)) {
            const price = operatorPrices.get(definition.id);
            if (price === undefined || definition.tier > level + 1) {
                continue;
            }

            assertPositiveSafeInteger(definition.tier, "operator tier");
            items.push({
                product: { type: "OPERATOR", definition },
                price,
                weight: remaining,
                aboveLevel: definition.tier > level,
            });
        }
    }
    if (targets.some(({ type }) => type === "EQUIPMENT")) {
        for (const { definition, remaining } of availableEquipment(match)) {
            const price = equipmentPrices.get(definition.id);
            if (price === undefined || definition.tier > level) {
                continue;
            }

            assertPositiveSafeInteger(definition.tier, "equipment tier");
            items.push({
                product: { type: "EQUIPMENT", definition },
                price,
                weight: remaining,
                aboveLevel: false,
            });
        }
    }

    return items;
}

export interface StockPlan {
    readonly terms: readonly RefreshTerm[];
    readonly draw: () => {
        readonly rngState: Seed;
        readonly shop: ShopState;
        readonly offers: readonly Offer[];
    };
}

function remaining(needs: readonly number[], candidate: Candidate): number[] {
    return needs.map((count, i) => (count > 0 && candidate.hits[i] ? count - 1 : count));
}

interface Draw {
    readonly index: number;
    readonly optional: boolean;
    readonly pool: readonly Candidate[];
}

function eligibleRules(
    shop: ShopState,
    pool: readonly Listing[],
    requirements: readonly RefreshRequirement[],
): readonly RefreshRequirement[] {
    const reserved: string[] = [];
    const active: RefreshRequirement[] = [];

    for (const rule of requirements) {
        if (rule.type !== "FILTER") {
            assertNonnegativeSafeInteger(rule.count, "refresh requirement count");

            if (!rule.count) {
                continue;
            }
        }
        if (rule.type === "PREFER" && !pool.some(({ product }) => rule.matches(product))) {
            continue;
        }
        if (!canUseBenefit(shop, reserved, rule.benefit)) {
            continue;
        }
        if (rule.benefit !== null) {
            reserved.push(rule.benefit);
        }

        active.push(rule);
    }

    return active;
}

function prepareDraws(
    targets: readonly StockTarget[],
    pool: readonly Listing[],
    active: readonly RefreshRequirement[],
): readonly Draw[] {
    const pools: Record<Product["type"], Candidate[]> = { OPERATOR: [], EQUIPMENT: [] };

    const stocked = new Set<Product["type"]>();

    for (const item of pool) {
        if (!item.aboveLevel) {
            stocked.add(item.product.type);
        }

        const hits = active.map((rule) => rule.matches(item.product));
        if (active.every((rule, i) => rule.type !== "FILTER" || hits[i])) {
            pools[item.product.type].push({ ...item, hits });
        }
    }

    // 余量不足允许空栏，临时筛选排空了本来可抽的类别仍按无解处理。
    return targets.map(({ index, type }) => ({
        index,
        optional: !stocked.has(type),
        pool: pools[type],
    }));
}

function availability(draws: readonly Draw[], allowances: readonly number[]) {
    function allowed(candidate: Candidate, needs: readonly number[]): boolean {
        return (
            !candidate.aboveLevel ||
            allowances.some((count, i) => count > 0 && needs[i]! > 0 && candidate.hits[i])
        );
    }

    // 同一商品可以满足多项保底。只按剩余栏位和缺额判定可行性，预览不抽样。
    const feasible = new Map<string, boolean>();

    function canFill(
        index: number,
        needs: readonly number[],
        pendingAllowances: readonly number[],
    ): boolean {
        if (needs.some((n) => n > draws.length - index)) {
            return false;
        }
        if (index === draws.length) {
            return true;
        }

        const key = `${index}:${needs.join(",")}:${pendingAllowances.join(",")}`;
        const cached = feasible.get(key);
        if (cached !== undefined) {
            return cached;
        }

        const draw = draws[index]!;
        const possible =
            draw.pool.some((item) => {
                const pending = remaining(pendingAllowances, item);
                if (allowed(item, needs)) {
                    return canFill(index + 1, remaining(needs, item), pending);
                }

                // 只有借用后项的越级资格时，才必须同时补齐该项的剩余缺额。
                return pendingAllowances.some((count, i) => {
                    if (!count || !item.hits[i]) {
                        return false;
                    }

                    const next = remaining(needs, item);
                    next[i] = count - 1;

                    return canFill(index + 1, next, pending);
                });
            }) ||
            (draw.optional && canFill(index + 1, needs, pendingAllowances));
        feasible.set(key, possible);

        return possible;
    }

    return { canFill, allowed };
}

interface Guarantees {
    readonly required: readonly number[];
    readonly canPick: (index: number, item: Candidate, needs: readonly number[]) => boolean;
}

function planGuarantees(
    draws: readonly Draw[],
    terms: readonly RefreshTerm[],
    automatic: boolean,
): Guarantees | null {
    const required = terms.map((rule) => (rule.type === "GUARANTEE" ? rule.count : 0));
    const allowances = terms.map((rule) =>
        rule.type === "GUARANTEE" && rule.allowNextTier ? rule.count : 0,
    );
    const { canFill, allowed } = availability(draws, allowances);
    // 自动补货按贡献顺序优先保留可兑现的保底。
    if (automatic && !canFill(0, required, [])) {
        const pendingAllowances = allowances.slice();
        required.fill(0);

        for (const [i, rule] of terms.entries()) {
            if (rule.type !== "GUARANTEE") {
                continue;
            }

            pendingAllowances[i] = 0;
            required[i] = rule.count;

            if (!canFill(0, required, pendingAllowances)) {
                required[i] = 0;
            }
        }
    }
    if (!canFill(0, required, [])) {
        return null;
    }

    return {
        required,
        canPick: (index, item, needs) =>
            allowed(item, needs) && canFill(index + 1, remaining(needs, item), []),
    };
}

function prioritize(
    options: readonly Candidate[],
    preferences: readonly number[],
): readonly Candidate[] {
    for (const [i, count] of preferences.entries()) {
        if (count > 0) {
            const priority = options.filter((item) => item.hits[i]);
            if (priority.length) {
                options = priority;
            }
        }
    }

    return options;
}

function drawStock(
    rngState: Seed,
    shop: ShopState,
    draws: readonly Draw[],
    terms: readonly RefreshTerm[],
    guarantees: Guarantees,
) {
    const items: StockItem[] = [];
    let needs = guarantees.required;
    let preferences = terms.map((rule) => (rule.type === "PREFER" ? rule.count : 0));

    for (const [index, draw] of draws.entries()) {
        const legal = draw.pool.filter((item) => guarantees.canPick(index, item, needs));
        if (!legal.length) {
            continue;
        }

        const options = prioritize(legal, preferences);
        const entries = options.map((item) => [item, item.weight] as const);
        const { state, value } = weighted(rngState, [entries[0]!, ...entries.slice(1)]);
        rngState = state;
        needs = remaining(needs, value);
        preferences = remaining(preferences, value);
        items.push({
            index: draw.index,
            offer: { product: value.product, price: value.price, frozen: false },
        });
    }

    const benefits = terms.flatMap((rule, i) => {
        if (
            !items.length ||
            rule.benefit === null ||
            (rule.type === "GUARANTEE" && !guarantees.required[i]) ||
            (rule.type === "PREFER" && preferences[i] === rule.count)
        ) {
            return [];
        }

        return [rule.benefit];
    });

    return { rngState, ...stockOffers(consumeBenefits(shop, benefits), items) };
}

export function planStock(
    match: MatchState,
    player: PlayerIndex,
    shop: ShopState,
    targets: readonly StockTarget[],
    requirements: readonly RefreshRequirement[],
    automatic: boolean,
): StockPlan | null {
    const pool = listings(match, player, shop, targets);
    const { rngState } = match.players[player]!;

    function solve(rules: readonly RefreshRequirement[]): StockPlan | null {
        const active = eligibleRules(shop, pool, rules);
        const draws = prepareDraws(targets, pool, active);
        const terms = active.map(term);
        const guarantees = planGuarantees(draws, terms, automatic);
        if (!guarantees) {
            return null;
        }
        if (
            !automatic &&
            draws.every((draw) => draw.optional) &&
            !guarantees.required.some(Boolean)
        ) {
            return null;
        }

        return { terms, draw: () => drawStock(rngState, shop, draws, terms, guarantees) };
    }

    const plan = solve(requirements);
    if (plan || !automatic || !requirements.some((rule) => rule.type === "FILTER")) {
        return plan;
    }

    return solve(requirements.filter((rule) => rule.type !== "FILTER"));
}

export function rerollOffer(
    match: MatchState,
    player: PlayerIndex,
    offerId: OfferId,
    requirements: readonly RefreshRequirement[],
): MatchState {
    const self = match.players[player];
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const { shop } = self;
    const found = locateOffer(shop, offerId);
    if (!found) {
        return match;
    }

    const target = { index: found.index, type: found.offer.product.type };
    const plan = planStock(match, player, shop, [target], requirements, false);
    if (!plan) {
        return match;
    }

    const { rngState, shop: updated } = plan.draw();

    return updatePlayer(match, player, (current) => ({ ...current, rngState, shop: updated }));
}
