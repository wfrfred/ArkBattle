import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { weighted, type Seed } from "arkbattle/core/common/rng.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import {
    availableOperators,
    canUseBenefit,
    consumeBenefits,
    type Offer,
    type OfferId,
    type Product,
    type ShopDefinition,
    type ShopState,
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

function listings(self: PlayerState, definition: ShopDefinition): Listing[] {
    const { level } = self.shop;
    const items: Listing[] = [];

    for (const item of availableOperators(self, definition)) {
        assertPositiveSafeInteger(item.tier, "operator tier");

        if (item.tier > level + 1) {
            continue;
        }

        const weight = definition.operatorWeight(item, level);
        assertNonnegativeNumber(weight, "operator weight");

        if (weight > 0) {
            const price = definition.operatorPrices[item.tier];
            assertNonnegativeSafeInteger(price, "operator price");
            items.push({
                product: { type: "OPERATOR", definition: item },
                price,
                weight,
                aboveLevel: item.tier > level,
            });
        }
    }
    for (const listing of definition.equipment) {
        if (listing.definition.tier <= level && listing.weight > 0) {
            items.push({
                product: { type: "EQUIPMENT", definition: listing.definition },
                price: listing.price,
                weight: listing.weight,
                aboveLevel: false,
            });
        }
    }

    return items;
}

export interface StockSlot {
    readonly slot: number;
    readonly type: Product["type"];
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
    readonly slot: number;
    readonly pool: readonly Candidate[];
}

function eligibleRules(
    shop: ShopState,
    slots: readonly StockSlot[],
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
        if (
            rule.type === "PREFER" &&
            !pool.some(
                ({ product }) =>
                    slots.some(({ type }) => type === product.type) && rule.matches(product),
            )
        ) {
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
    slots: readonly StockSlot[],
    pool: readonly Listing[],
    active: readonly RefreshRequirement[],
): readonly Draw[] {
    const pools: Record<Product["type"], Candidate[]> = { OPERATOR: [], EQUIPMENT: [] };

    for (const item of pool) {
        const hits = active.map((rule) => rule.matches(item.product));
        if (active.every((rule, i) => rule.type !== "FILTER" || hits[i])) {
            pools[item.product.type].push({ ...item, hits });
        }
    }

    return slots.map(({ slot, type }) => ({ slot, pool: pools[type] }));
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

        const possible = draws[index]!.pool.some((item) => {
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
        });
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
    // 自动补货按贡献顺序优先保留前面的保底，绝不放宽禁用和池限制。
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
    self: PlayerState,
    draws: readonly Draw[],
    terms: readonly RefreshTerm[],
    guarantees: Guarantees,
) {
    let { rngState } = self;
    let { nextOfferId } = self.shop;
    const slots = self.shop.slots.slice();
    const offers: Offer[] = [];
    let needs = guarantees.required;
    let preferences = terms.map((rule) => (rule.type === "PREFER" ? rule.count : 0));

    for (const [index, { slot, pool }] of draws.entries()) {
        const legal = pool.filter((item) => guarantees.canPick(index, item, needs));
        const options = prioritize(legal, preferences);
        const entries = options.map((item) => [item, item.weight] as const);
        const { state, value } = weighted(rngState, [entries[0]!, ...entries.slice(1)]);
        rngState = state;
        needs = remaining(needs, value);
        preferences = remaining(preferences, value);
        const offer = {
            id: nextOfferId++ as OfferId,
            product: value.product,
            price: value.price,
            frozen: false,
        };
        slots[slot] = offer;
        offers.push(offer);
    }

    const benefits = terms.flatMap((rule, i) => {
        if (
            !draws.length ||
            rule.benefit === null ||
            (rule.type === "GUARANTEE" && !guarantees.required[i]) ||
            (rule.type === "PREFER" && preferences[i] === rule.count)
        ) {
            return [];
        }

        return [rule.benefit];
    });

    return {
        rngState,
        offers,
        shop: { ...consumeBenefits(self.shop, benefits), slots, nextOfferId },
    };
}

function solve(
    self: PlayerState,
    slots: readonly StockSlot[],
    pool: readonly Listing[],
    requirements: readonly RefreshRequirement[],
    automatic: boolean,
): StockPlan | null {
    const active = eligibleRules(self.shop, slots, pool, requirements);
    const draws = prepareDraws(slots, pool, active);
    const terms = active.map(term);
    const guarantees = planGuarantees(draws, terms, automatic);

    return guarantees && { terms, draw: () => drawStock(self, draws, terms, guarantees) };
}

export function planStock(
    self: PlayerState,
    definition: ShopDefinition,
    slots: readonly StockSlot[],
    requirements: readonly RefreshRequirement[],
    automatic: boolean,
): StockPlan | null {
    if (!automatic && slots.length === 0) {
        return null;
    }

    const pool = listings(self, definition);
    const plan = solve(self, slots, pool, requirements, automatic);
    if (plan || !automatic || !requirements.some((rule) => rule.type === "FILTER")) {
        return plan;
    }

    // 临时筛选不能中断入轮，重试时仍限定在同一实选池和禁用表内。
    return solve(
        self,
        slots,
        pool,
        requirements.filter((rule) => rule.type !== "FILTER"),
        true,
    );
}

export function rerollOffer(
    match: MatchState,
    player: PlayerIndex,
    offerId: OfferId,
    requirements: readonly RefreshRequirement[],
): MatchState {
    const self = match.players[player];
    const definition = match.definition.shop;
    if (!definition || self?.eliminatedRound !== null || !Number.isSafeInteger(offerId)) {
        return match;
    }

    const { shop } = self;
    const slot = shop.slots.findIndex((offer) => offer?.id === offerId);
    const offer = shop.slots[slot];
    if (!offer) {
        return match;
    }

    const plan = planStock(
        self,
        definition,
        [{ slot, type: offer.product.type }],
        requirements,
        false,
    );
    if (!plan) {
        return match;
    }

    const result = plan.draw();

    return updatePlayer(match, player, (current) => ({
        ...current,
        rngState: result.rngState,
        shop: result.shop,
    }));
}
