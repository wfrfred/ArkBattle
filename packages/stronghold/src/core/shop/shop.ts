import {
    assert,
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import type { ChessDefinition, Tier } from "../chess/chess.js";
import type { EquipmentDefinition } from "../equipment/index.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";

export type OfferId = number & { readonly offer: unique symbol };

export type Product =
    | { readonly type: "OPERATOR"; readonly definition: ChessDefinition }
    | { readonly type: "EQUIPMENT"; readonly definition: EquipmentDefinition };

export interface InitialOffer {
    readonly product: Product;
    readonly price: number;
    readonly frozen: boolean;
}

export interface Offer extends InitialOffer {
    readonly id: OfferId;
}

export interface InitialShop {
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly freeRefreshes: number;
    readonly specialRefreshes: number;
    readonly slots: readonly (InitialOffer | null)[];
}

export interface ShopState extends InitialShop {
    readonly slots: readonly (Offer | null)[];
    readonly nextOfferId: number;
    readonly benefits: ReadonlyMap<string, number>;
}

export interface ShopLevel {
    readonly operatorSlots: number;
    readonly equipmentSlots: number;
    readonly upgradePrice: number | null;
}

export interface EquipmentListing {
    readonly definition: EquipmentDefinition;
    readonly price: number;
    readonly weight: number;
}

export interface ShopDefinition {
    readonly levels: readonly ShopLevel[];
    readonly equipment: readonly EquipmentListing[];
    readonly operatorPrices: Readonly<Record<Tier, number>>;
    readonly operatorWeight: (definition: ChessDefinition, level: number) => number;
    readonly disabledOperators: ReadonlySet<string>;
    readonly refreshPrice: number;
    readonly upgradeDiscount: number;
    readonly stockOnUpgrade: boolean;
    readonly retainFrozenOnRefresh: boolean;
    readonly promotionOptions: number;
}

export function availableOperators(
    self: PlayerState,
    definition: ShopDefinition,
): readonly ChessDefinition[] {
    return self.roster.filter(
        (item) => !item.isGolden && !definition.disabledOperators.has(item.id),
    );
}

function validateDefinition(definition: ShopDefinition): void {
    const { levels, equipment } = definition;
    assertNonnegativeSafeInteger(definition.refreshPrice, "refresh price");
    assertNonnegativeSafeInteger(definition.upgradeDiscount, "round upgrade discount");
    assertNonnegativeSafeInteger(definition.promotionOptions, "promotion options");
    assert(
        typeof definition.stockOnUpgrade === "boolean",
        "missing upgrade stock policy",
        RangeError,
    );
    assert(
        typeof definition.retainFrozenOnRefresh === "boolean",
        "missing refresh retention policy",
        RangeError,
    );
    assert(typeof definition.operatorWeight === "function", "missing operator weights", RangeError);
    assert(definition.disabledOperators, "missing operator exclusions", RangeError);

    for (const listing of equipment) {
        assertPositiveSafeInteger(listing.definition.tier, "equipment tier");
        assertNonnegativeSafeInteger(listing.price, "equipment price");
        assertNonnegativeNumber(listing.weight, "equipment weight");
    }
    for (const [i, row] of levels.entries()) {
        const previous = levels[i - 1];
        assertNonnegativeSafeInteger(row.operatorSlots, "operator slots");
        assertNonnegativeSafeInteger(row.equipmentSlots, "equipment slots");

        if (
            previous &&
            (row.operatorSlots < previous.operatorSlots ||
                row.equipmentSlots < previous.equipmentSlots)
        ) {
            throw new RangeError("a shop upgrade cannot remove slots");
        }
        if (i === levels.length - 1) {
            assert(row.upgradePrice === null, "maximum shop level cannot be upgraded", RangeError);
        } else {
            assertNonnegativeSafeInteger(row.upgradePrice, "level upgrade price");
        }
        if (
            row.equipmentSlots &&
            !equipment.some((item) => item.weight > 0 && item.definition.tier <= i + 1)
        ) {
            throw new RangeError("shop level has no eligible equipment");
        }
    }
}

// 新栏追加到末尾，升级不改变已有商品的栏号。
export function slotTypes(definition: ShopDefinition, level: number): Product["type"][] {
    const slots: Product["type"][] = [];

    for (let i = 0; i < level; i++) {
        const row = definition.levels[i]!;
        const previous = definition.levels[i - 1];

        for (let n = previous?.operatorSlots ?? 0; n < row.operatorSlots; n++) {
            slots.push("OPERATOR");
        }
        for (let n = previous?.equipmentSlots ?? 0; n < row.equipmentSlots; n++) {
            slots.push("EQUIPMENT");
        }
    }

    return slots;
}

function validateOffer(offer: InitialOffer): void {
    assertNonnegativeSafeInteger(offer.price, "offer price");
    assert(typeof offer.frozen === "boolean", "missing offer retention", RangeError);
    assertPositiveSafeInteger(offer.product.definition.tier, "product tier");
}

export function initializeShop(input: InitialShop, definition: ShopDefinition | null): ShopState {
    const { level, upgradePrice, freeRefreshes, specialRefreshes } = input;
    assertPositiveSafeInteger(level, "shop level");

    if (upgradePrice !== null) {
        assertNonnegativeSafeInteger(upgradePrice, "upgrade price");
    }

    assertNonnegativeSafeInteger(freeRefreshes, "free refreshes");
    assertNonnegativeSafeInteger(specialRefreshes, "special refreshes");
    let types: Product["type"][] | null = null;
    if (definition !== null) {
        validateDefinition(definition);
        const row = definition.levels[level - 1];
        assert(row, "unknown shop level", RangeError);

        if (row.upgradePrice === null) {
            assert(upgradePrice === null, "maximum shop level cannot be upgraded", RangeError);
        } else if (upgradePrice === null || upgradePrice > row.upgradePrice) {
            throw new RangeError("upgrade price outside the current level");
        }

        types = slotTypes(definition, level);
    }

    const slots = new Array<Offer | null>(types?.length ?? input.slots.length).fill(null);
    let nextOfferId = 0;

    for (const [slot, offer] of input.slots.entries()) {
        if (offer === null) {
            continue;
        }

        validateOffer(offer);

        if (types && types[slot] !== offer.product.type) {
            throw new RangeError("offer does not fit this shop slot");
        }

        slots[slot] = { ...offer, id: nextOfferId++ as OfferId };
    }

    return {
        level,
        upgradePrice,
        freeRefreshes,
        specialRefreshes,
        slots,
        nextOfferId,
        benefits: new Map(),
    };
}

export function openingShop(definition: ShopDefinition | null): InitialShop {
    if (definition !== null && !definition.levels.length) {
        throw new RangeError("a shop requires at least one level");
    }

    return {
        level: 1,
        upgradePrice: definition === null ? null : definition.levels[0]!.upgradePrice,
        specialRefreshes: 0,
        freeRefreshes: 0,
        slots: [],
    };
}

export function grantShopBenefit(
    match: MatchState,
    player: PlayerIndex,
    benefit: string,
    count: number,
): MatchState {
    assertNonnegativeSafeInteger(count, "benefit count");

    if (count === 0) {
        return match;
    }

    return updatePlayer(match, player, (self) => {
        const benefits = new Map(self.shop.benefits);
        const total = (benefits.get(benefit) ?? 0) + count;
        assertNonnegativeSafeInteger(total, "benefit balance");
        benefits.set(benefit, total);

        return { ...self, shop: { ...self.shop, benefits } };
    });
}

export function canUseBenefit(
    shop: ShopState,
    used: readonly string[],
    key: string | null,
): boolean {
    return key === null || (shop.benefits.get(key) ?? 0) > used.filter((id) => id === key).length;
}

export function consumeBenefits(shop: ShopState, used: readonly string[]): ShopState {
    if (!used.length) {
        return shop;
    }

    const benefits = new Map(shop.benefits);

    for (const key of used) {
        const count = benefits.get(key);
        assert(count, "benefit exhausted", RangeError);
        const remaining = count - 1;
        if (remaining > 0) {
            benefits.set(key, remaining);
        } else {
            benefits.delete(key);
        }
    }

    return { ...shop, benefits };
}

export function sameIdentifiers<T extends string | number | null>(
    current: readonly T[],
    quoted: readonly T[],
): boolean {
    return (
        Array.isArray(quoted) &&
        current.length === quoted.length &&
        current.every((key, i) => quoted[i] === key)
    );
}

export function setShopFrozen(
    match: MatchState,
    player: PlayerIndex,
    frozen: boolean,
    offerId: OfferId | null,
): MatchState {
    const self = editablePlayer(match, player);
    if (!match.definition.shop || !self || typeof frozen !== "boolean") {
        return match;
    }

    const { shop } = self;
    const applies = (offer: Offer | null) =>
        offer && (offerId === null || offer.id === offerId) && offer.frozen !== frozen;
    if (!shop.slots.some(applies)) {
        return match;
    }

    const slots = shop.slots.map((offer) =>
        offer && applies(offer) ? { ...offer, frozen } : offer,
    );

    return updatePlayer(match, player, (current) => ({ ...current, shop: { ...shop, slots } }));
}

// 规则直接取走、销毁或换入商品，均不登记成交或整店刷新。
export function replaceOffer(
    match: MatchState,
    player: PlayerIndex,
    offerId: OfferId,
    replacement: InitialOffer | null,
): MatchState {
    const current = match.players[player];
    if (current?.eliminatedRound !== null || !Number.isSafeInteger(offerId)) {
        return match;
    }

    const { shop } = current;
    const slot = shop.slots.findIndex((offer) => offer?.id === offerId);
    if (slot < 0 || (replacement && shop.slots[slot]!.product.type !== replacement.product.type)) {
        return match;
    }
    if (replacement) {
        validateOffer(replacement);
    }

    const slots = shop.slots.slice();
    let nextOfferId = shop.nextOfferId;
    slots[slot] = replacement && { ...replacement, id: nextOfferId++ as OfferId };

    return updatePlayer(match, player, (self) => ({
        ...self,
        shop: { ...shop, slots, nextOfferId },
    }));
}
