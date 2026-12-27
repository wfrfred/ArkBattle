import {
    assert,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import type { ChessDefinition, ChessDefinitionId } from "../chess/chess.js";
import type { EquipmentDefinition, EquipmentDefinitionId } from "../equipment/index.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";

export type OfferId = number & { readonly offer: unique symbol };

export interface OperatorProduct {
    readonly type: "OPERATOR";
    readonly definition: ChessDefinition;
}

export interface EquipmentProduct {
    readonly type: "EQUIPMENT";
    readonly definition: EquipmentDefinition;
}

export type Product = OperatorProduct | EquipmentProduct;

export function registeredProduct(
    match: MatchState,
    player: PlayerIndex,
    product: Product,
): boolean {
    if (product.type === "EQUIPMENT") {
        return match.equipmentPool.definition.entries.has(product.definition.id);
    }

    const { normalId, id } = product.definition;
    const { personalPool, loadouts } = match.players[player]!;

    return (
        loadouts.has(id) &&
        (match.operatorPool.definition.entries.has(normalId) ||
            personalPool.definition.entries.has(normalId))
    );
}

export interface InitialOffer<P extends Product = Product> {
    readonly product: P;
    readonly price: number;
    readonly frozen: boolean;
}

export interface Offer<P extends Product = Product> {
    readonly id: OfferId;
    readonly product: P;
    readonly price: number;
    readonly frozen: boolean;
}

export interface InitialShop {
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly freeRefreshes: number;
    readonly specialRefreshes: number;
    readonly operators: readonly (InitialOffer<OperatorProduct> | null)[];
    readonly equipment: readonly (InitialOffer<EquipmentProduct> | null)[];
}

export interface ShopState {
    readonly definition: ShopDefinition;
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly freeRefreshes: number;
    readonly specialRefreshes: number;
    readonly operators: readonly (Offer<OperatorProduct> | null)[];
    readonly equipment: readonly (Offer<EquipmentProduct> | null)[];
    readonly nextOfferId: number;
    readonly benefits: ReadonlyMap<string, number>;
}

export interface ShopLevel {
    readonly operatorSlots: number;
    readonly equipmentSlots: number;
    readonly upgradePrice: number | null;
}

export interface ShopDefinition {
    readonly levels: readonly ShopLevel[];
    readonly operatorPrices: ReadonlyMap<ChessDefinitionId, number>;
    readonly equipmentPrices: ReadonlyMap<EquipmentDefinitionId, number>;
    readonly refreshPrice: number;
    readonly upgradeDiscount: number;
    readonly stockOnUpgrade: boolean;
    readonly retainFrozenOnRefresh: boolean;
}

function validateDefinition(definition: ShopDefinition): void {
    const { levels } = definition;
    assertNonnegativeSafeInteger(definition.refreshPrice, "refresh price");
    assertNonnegativeSafeInteger(definition.upgradeDiscount, "round upgrade discount");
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

    for (const price of definition.operatorPrices.values()) {
        assertNonnegativeSafeInteger(price, "operator price");
    }
    for (const price of definition.equipmentPrices.values()) {
        assertNonnegativeSafeInteger(price, "equipment price");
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
    }
}

function validateOffer(offer: InitialOffer): void {
    assertNonnegativeSafeInteger(offer.price, "offer price");
    assert(typeof offer.frozen === "boolean", "missing offer retention", RangeError);
    assertPositiveSafeInteger(offer.product.definition.tier, "product tier");
}

export function initializeShop(input: InitialShop, definition: ShopDefinition): ShopState {
    const { level, upgradePrice, freeRefreshes, specialRefreshes } = input;
    assertPositiveSafeInteger(level, "shop level");

    if (upgradePrice !== null) {
        assertNonnegativeSafeInteger(upgradePrice, "upgrade price");
    }

    assertNonnegativeSafeInteger(freeRefreshes, "free refreshes");
    assertNonnegativeSafeInteger(specialRefreshes, "special refreshes");
    validateDefinition(definition);
    const row = definition.levels[level - 1];
    assert(row, "unknown shop level", RangeError);

    if (row.upgradePrice === null) {
        assert(upgradePrice === null, "maximum shop level cannot be upgraded", RangeError);
    } else if (upgradePrice === null || upgradePrice > row.upgradePrice) {
        throw new RangeError("upgrade price outside the current level");
    }

    let nextOfferId = 0;

    function initializeRow<P extends Product>(
        type: P["type"],
        offers: readonly (InitialOffer<P> | null)[],
        capacity: number,
    ): (Offer<P> | null)[] {
        assert(offers.length <= capacity, "too many initial offers", RangeError);
        const result = new Array<Offer<P> | null>(capacity).fill(null);

        for (const [index, offer] of offers.entries()) {
            if (offer !== null) {
                assert(offer.product.type === type, "offer on wrong shelf", RangeError);
                validateOffer(offer);
                result[index] = { ...offer, id: nextOfferId++ as OfferId };
            }
        }

        return result;
    }

    const operators = initializeRow("OPERATOR", input.operators, row.operatorSlots);
    const equipment = initializeRow("EQUIPMENT", input.equipment, row.equipmentSlots);

    return {
        definition,
        level,
        upgradePrice,
        freeRefreshes,
        specialRefreshes,
        operators,
        equipment,
        nextOfferId,
        benefits: new Map(),
    };
}

export function openingShop(definition: ShopDefinition): InitialShop {
    const first = definition.levels[0];
    assert(first, "a shop requires at least one level", RangeError);

    return {
        level: 1,
        upgradePrice: first.upgradePrice,
        specialRefreshes: 0,
        freeRefreshes: 0,
        operators: [],
        equipment: [],
    };
}

export function locateOffer(shop: ShopState, id: OfferId) {
    if (!Number.isSafeInteger(id)) {
        return null;
    }

    for (const row of [shop.operators, shop.equipment]) {
        const index = row.findIndex((offer) => offer?.id === id);
        if (index >= 0) {
            return { index, offer: row[index]! };
        }
    }

    return null;
}

export interface ShopSnapshot {
    readonly operators: readonly (OfferId | null)[];
    readonly equipment: readonly (OfferId | null)[];
}

export function snapshot(shop: ShopState): ShopSnapshot {
    const id = (offer: Offer | null) => offer?.id ?? null;

    return { operators: shop.operators.map(id), equipment: shop.equipment.map(id) };
}

export function sameStock(current: ShopSnapshot, quoted: ShopSnapshot): boolean {
    return (
        sameIdentifiers(current.operators, quoted.operators) &&
        sameIdentifiers(current.equipment, quoted.equipment)
    );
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
    if (!self || typeof frozen !== "boolean") {
        return match;
    }

    const { shop } = self;

    function freeze<P extends Product>(row: readonly (Offer<P> | null)[]) {
        const applies = (offer: Offer<P> | null) =>
            offer && (offerId === null || offer.id === offerId) && offer.frozen !== frozen;

        return row.some(applies)
            ? row.map((offer) => (offer && applies(offer) ? { ...offer, frozen } : offer))
            : row;
    }

    const operators = freeze(shop.operators);
    const equipment = freeze(shop.equipment);
    if (operators === shop.operators && equipment === shop.equipment) {
        return match;
    }

    return updatePlayer(match, player, (current) => ({
        ...current,
        shop: { ...shop, operators, equipment },
    }));
}

export function removeOffer(shop: ShopState, offer: Offer): ShopState {
    const remove = <P extends Product>(item: Offer<P> | null) =>
        item?.id === offer.id ? null : item;

    return offer.product.type === "OPERATOR"
        ? { ...shop, operators: shop.operators.map(remove) }
        : { ...shop, equipment: shop.equipment.map(remove) };
}

export interface StockItem {
    readonly index: number;
    readonly offer: InitialOffer;
}

export function stockOffers(shop: ShopState, items: readonly StockItem[]) {
    let { nextOfferId } = shop;
    const operators = shop.operators.slice();
    const equipment = shop.equipment.slice();
    const offers: Offer[] = [];

    for (const { index, offer } of items) {
        const { product, price, frozen } = offer;
        const id = nextOfferId++ as OfferId;
        if (product.type === "OPERATOR") {
            const added = { id, product, price, frozen };
            operators[index] = added;
            offers.push(added);
        } else {
            const added = { id, product, price, frozen };
            equipment[index] = added;
            offers.push(added);
        }
    }

    return { shop: { ...shop, operators, equipment, nextOfferId }, offers };
}

// 规则直接取走、销毁或换入商品，均不登记成交或整店刷新。
export function replaceOffer(
    match: MatchState,
    player: PlayerIndex,
    offerId: OfferId,
    replacement: InitialOffer | null,
): MatchState {
    const current = match.players[player];
    if (current?.eliminatedRound !== null) {
        return match;
    }

    const { shop } = current;
    const found = locateOffer(shop, offerId);
    if (!found || (replacement && replacement.product.type !== found.offer.product.type)) {
        return match;
    }
    if (replacement) {
        if (!registeredProduct(match, player, replacement.product)) {
            return match;
        }

        validateOffer(replacement);
    }

    const updated = replacement
        ? stockOffers(shop, [{ index: found.index, offer: replacement }]).shop
        : removeOffer(shop, found.offer);

    return updatePlayer(match, player, (self) => ({ ...self, shop: updated }));
}
