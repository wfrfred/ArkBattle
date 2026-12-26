import { sample, weighted, type Seed } from "arkbattle/core/common/rng.js";
import type { ChessDefinition } from "../chess/chess.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import {
    consumeBenefits,
    type Offer,
    type OfferId,
    type Product,
    type ShopDefinition,
} from "./shop.js";

interface Guarantee {
    readonly type: "GUARANTEE";
    readonly count: number;
    readonly allowNextTier?: boolean;
}

export type RefreshRequirement = {
    readonly matches: (product: Product) => boolean;
    readonly benefit?: string;
} & (
    Guarantee | { readonly type: "PREFER"; readonly count?: number } | { readonly type: "FILTER" }
);

const operatorPrices = [2, 3, 3, 3, 4, 4];

function availableOperators(self: PlayerState, definition: ShopDefinition): ChessDefinition[] {
    return [...self.roster.values()].filter(
        (item) => !item.isGolden && !definition.disabledOperators?.has(item.id),
    );
}

export function drawPromotionOptions(
    match: MatchState,
    player: PlayerIndex,
): { state: MatchState; value: readonly ChessDefinition[] } {
    const self = match.players[player]!;
    const definition = match.definition.shop ?? {};
    const tier = Math.min(6, self.shop.level + 1);
    const pool = availableOperators(self, definition).filter((item) => item.tier === tier);
    const { state: rngState, value } = sample(
        self.rngState,
        pool,
        definition.promotionOptions ?? 3,
    );
    return {
        state: value.length
            ? updatePlayer(match, player, (current) => ({ ...current, rngState }))
            : match,
        value,
    };
}

interface Candidate {
    readonly product: Product;
    readonly price: number;
    readonly weight: number;
    readonly aboveLevel: boolean;
    readonly hits: readonly boolean[];
}

function candidates(
    self: PlayerState,
    definition: ShopDefinition,
    requirements: readonly RefreshRequirement[],
) {
    const { level } = self.shop;
    const pools: Record<Product["type"], Candidate[]> = { OPERATOR: [], EQUIPMENT: [] };
    function add(product: Product, price: number, weight: number, aboveLevel: boolean) {
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isSafeInteger(price) || price < 0) {
            return;
        }
        const hits = requirements.map((rule) => rule.matches(product));
        if (
            aboveLevel &&
            !requirements.some(
                (rule, i) => rule.type === "GUARANTEE" && rule.allowNextTier && hits[i],
            )
        ) {
            return;
        }
        if (requirements.some((rule, i) => rule.type === "FILTER" && !hits[i])) {
            return;
        }
        pools[product.type].push({ product, price, weight, aboveLevel, hits });
    }
    for (const item of availableOperators(self, definition)) {
        if (item.tier <= level + 1) {
            const price = (definition.operatorPrices ?? operatorPrices)[item.tier - 1];
            if (price !== undefined) {
                add(
                    { type: "OPERATOR", definition: item },
                    price,
                    definition.operatorWeight?.(item, level) ?? 1,
                    item.tier > level,
                );
            }
        }
    }
    for (const listing of definition.equipment ?? []) {
        if ((listing.definition.tier ?? 1) <= level) {
            add(
                { type: "EQUIPMENT", definition: listing.definition },
                listing.price,
                listing.weight ?? 1,
                false,
            );
        }
    }
    return pools;
}

interface Draw {
    readonly slot: number;
    readonly pool: readonly Candidate[];
}

export interface StockSlot {
    readonly slot: number;
    readonly type: Product["type"];
}

export interface StockPlan {
    readonly benefits: readonly string[];
    readonly draw: (
        seed: Seed,
        firstId: number,
    ) => {
        readonly rngState: Seed;
        readonly nextOfferId: number;
        readonly offers: ReadonlyMap<number, Offer>;
    };
}

function remaining(needs: readonly number[], candidate: Candidate): number[] {
    return needs.map((count, i) => (count > 0 && candidate.hits[i] ? count - 1 : count));
}

export function planStock(
    self: PlayerState,
    definition: ShopDefinition,
    slots: readonly StockSlot[],
    requirements: readonly RefreshRequirement[],
    automatic = false,
): StockPlan | null {
    const active = requirements.filter(
        (rule) => rule.benefit === undefined || (self.shop.benefits.get(rule.benefit) ?? 0) > 0,
    );
    const pools = candidates(self, definition, active);
    const draws: Draw[] = [];
    for (const { slot, type } of slots) {
        const pool = pools[type];
        if (pool.length) {
            draws.push({ slot, pool });
        } else if (!(type === "EQUIPMENT" && !definition.equipment?.length)) {
            return null;
        }
    }
    if (!automatic && !draws.length) {
        return null;
    }

    const required = active.map((rule) => (rule.type === "GUARANTEE" ? rule.count : 0));
    const preferred = active.map((rule) =>
        rule.type === "PREFER" ? (rule.count ?? draws.length) : 0,
    );
    if (![...required, ...preferred].every((n) => Number.isSafeInteger(n) && n >= 0)) {
        return null;
    }

    function allowed(candidate: Candidate, needs: readonly number[]): boolean {
        return (
            !candidate.aboveLevel ||
            active.some(
                (rule, i) =>
                    rule.type === "GUARANTEE" &&
                    rule.allowNextTier &&
                    needs[i]! > 0 &&
                    candidate.hits[i],
            )
        );
    }

    // 同一商品可以满足多项保底。只按剩余栏位和缺额判定可行性，预览不抽样。
    const feasible = new Map<string, boolean>();
    function canFill(
        index: number,
        needs: readonly number[],
        pendingAllowances: readonly number[] = [],
    ): boolean {
        if (needs.some((n) => n > draws.length - index)) {
            return false;
        }
        if (index === draws.length) {
            return true;
        }
        const key = `${index}:${needs.join(",")}:${pendingAllowances.join(",")}`;
        let possible = feasible.get(key);
        if (possible === undefined) {
            possible = draws[index]!.pool.some((item) => {
                const pending = pendingAllowances.length
                    ? remaining(pendingAllowances, item)
                    : pendingAllowances;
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
        }
        return possible;
    }

    // 自动补货按贡献顺序优先保留前面的保底，绝不放宽禁用和池限制。
    const dropped = new Set<number>();
    if (automatic && !canFill(0, required)) {
        const pendingAllowances = active.map((rule, i) =>
            rule.type === "GUARANTEE" &&
            rule.allowNextTier &&
            pools.OPERATOR.some((item) => item.aboveLevel && item.hits[i])
                ? rule.count
                : 0,
        );
        required.fill(0);
        for (const [i, rule] of active.entries()) {
            if (rule.type !== "GUARANTEE" || !rule.count) {
                continue;
            }
            pendingAllowances[i] = 0;
            required[i] = rule.count;
            const pending = pendingAllowances.some(Boolean) ? pendingAllowances : [];
            if (!canFill(0, required, pending)) {
                required[i] = 0;
                dropped.add(i);
            }
        }
    }
    if (!canFill(0, required)) {
        return null;
    }

    const benefits = new Set<string>();
    active.forEach((rule, i) => {
        if (draws.length && rule.benefit !== undefined && !dropped.has(i)) {
            benefits.add(rule.benefit);
        }
    });

    return {
        benefits: [...benefits],
        draw(rngState, nextOfferId) {
            const offers = new Map<number, Offer>();
            let needs = required;
            let preferences = preferred;
            for (const [index, { slot, pool }] of draws.entries()) {
                let options = pool.filter(
                    (item) => allowed(item, needs) && canFill(index + 1, remaining(needs, item)),
                );
                for (const [i, count] of preferences.entries()) {
                    if (count > 0) {
                        const priority = options.filter((item) => item.hits[i]);
                        if (priority.length) {
                            options = priority;
                        }
                    }
                }
                const entries = options.map((item) => [item, item.weight] as const);
                const { state, value } = weighted(rngState, [entries[0]!, ...entries.slice(1)]);
                rngState = state;
                needs = remaining(needs, value);
                preferences = remaining(preferences, value);
                offers.set(slot, {
                    id: nextOfferId++ as OfferId,
                    product: value.product,
                    price: value.price,
                    frozen: false,
                });
            }
            return { rngState, nextOfferId, offers };
        },
    };
}

export function rerollOffer(
    match: MatchState,
    player: PlayerIndex,
    offerId: OfferId,
    requirements: readonly RefreshRequirement[] = [],
): MatchState {
    const self = match.players[player];
    if (!self || self.eliminatedRound !== null || !Number.isSafeInteger(offerId)) {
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
        match.definition.shop ?? {},
        [{ slot, type: offer.product.type }],
        requirements,
    );
    if (!plan) {
        return match;
    }
    const { rngState, nextOfferId, offers } = plan.draw(self.rngState, shop.nextOfferId);
    const slots = shop.slots.slice();
    slots[slot] = offers.get(slot)!;
    return updatePlayer(match, player, (current) => ({
        ...current,
        rngState,
        shop: { ...consumeBenefits(shop, plan.benefits), slots, nextOfferId },
    }));
}
