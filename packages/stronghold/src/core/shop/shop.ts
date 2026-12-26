import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import type { ChessDefinition } from "../chess/chess.js";
import type { EquipmentDefinition } from "../equipment/index.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";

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
    readonly refreshPrice: number;
    readonly freeRefreshes: number;
    readonly specialRefreshes: number;
    readonly slots: readonly (InitialOffer | null)[];
}

export interface ShopState extends InitialShop {
    readonly slots: readonly (Offer | null)[];
    readonly nextOfferId: number;
    readonly benefits: ReadonlyMap<string, number>;
    readonly upgradeDiscounts: ReadonlySet<string>;
}

export interface ShopLevel {
    readonly operatorSlots: number;
    readonly equipmentSlots: number;
    readonly upgradePrice: number | null;
}

export interface EquipmentListing {
    readonly definition: EquipmentDefinition;
    readonly price: number;
    readonly weight?: number;
}

export interface ShopDefinition {
    readonly levels?: readonly ShopLevel[];
    readonly equipment?: readonly EquipmentListing[];
    readonly operatorPrices?: readonly number[];
    readonly operatorWeight?: (definition: ChessDefinition, level: number) => number;
    readonly disabledOperators?: ReadonlySet<string>;
    readonly refreshPrice?: number;
    readonly upgradeDiscount?: number;
    readonly stockOnUpgrade?: boolean;
    readonly retainFrozenOnRefresh?: boolean;
    readonly promotionOptions?: number;
}

const standardLevels: readonly ShopLevel[] = [
    { operatorSlots: 3, equipmentSlots: 1, upgradePrice: 5 },
    { operatorSlots: 4, equipmentSlots: 1, upgradePrice: 8 },
    { operatorSlots: 4, equipmentSlots: 1, upgradePrice: 11 },
    { operatorSlots: 5, equipmentSlots: 1, upgradePrice: 12 },
    { operatorSlots: 5, equipmentSlots: 1, upgradePrice: 13 },
    { operatorSlots: 5, equipmentSlots: 1, upgradePrice: null },
];

export function shopLevels(definition: ShopDefinition): readonly ShopLevel[] {
    return definition.levels ?? standardLevels;
}

// 新栏追加到末尾，升级不改变已有商品的栏号。
export function slotTypes(definition: ShopDefinition, level: number): Product["type"][] {
    const slots: Product["type"][] = [];
    let operators = 0;
    let equipment = 0;
    for (const row of shopLevels(definition).slice(0, level)) {
        assertNonnegativeSafeInteger(row.operatorSlots - operators, "additional operator slots");
        assertNonnegativeSafeInteger(row.equipmentSlots - equipment, "additional equipment slots");
        while (operators < row.operatorSlots) {
            slots.push("OPERATOR");
            operators++;
        }
        while (equipment < row.equipmentSlots) {
            slots.push("EQUIPMENT");
            equipment++;
        }
    }
    return slots;
}

export function initializeShop(input: InitialShop): ShopState {
    assertPositiveSafeInteger(input.level, "shop level");
    if (input.upgradePrice !== null) {
        assertNonnegativeSafeInteger(input.upgradePrice, "upgrade price");
    }
    assertNonnegativeSafeInteger(input.refreshPrice, "refresh price");
    assertNonnegativeSafeInteger(input.freeRefreshes, "free refreshes");
    assertNonnegativeSafeInteger(input.specialRefreshes, "special refreshes");
    let nextOfferId = 0;
    const slots = input.slots.map((offer) => {
        if (offer === null) {
            return null;
        }
        assertNonnegativeSafeInteger(offer.price, "offer price");
        return { ...offer, id: nextOfferId++ as OfferId };
    });
    return { ...input, slots, nextOfferId, benefits: new Map(), upgradeDiscounts: new Set() };
}

export function openingShop(definition: ShopDefinition): InitialShop {
    const levels = shopLevels(definition);
    if (!levels.length) {
        throw new RangeError("a shop requires at least one level");
    }
    slotTypes(definition, levels.length);
    return {
        level: 1,
        upgradePrice: levels.length === 1 ? null : levels[0]!.upgradePrice,
        refreshPrice: definition.refreshPrice ?? 1,
        specialRefreshes: 0,
        freeRefreshes: 0,
        slots: slotTypes(definition, 1).map(() => null),
    };
}

export function grantShopBenefit(
    match: MatchState,
    player: PlayerIndex,
    benefit: string,
    count = 1,
): MatchState {
    assertNonnegativeSafeInteger(count, "benefit count");
    if (count === 0) {
        return match;
    }
    return updatePlayer(match, player, (self) => {
        const benefits = new Map(self.shop.benefits);
        benefits.set(benefit, (benefits.get(benefit) ?? 0) + count);
        return { ...self, shop: { ...self.shop, benefits } };
    });
}

export function consumeBenefits(shop: ShopState, used: readonly string[]): ShopState {
    if (!used.length) {
        return shop;
    }
    const benefits = new Map(shop.benefits);
    for (const key of used) {
        const remaining = benefits.get(key)! - 1;
        if (remaining > 0) {
            benefits.set(key, remaining);
        } else {
            benefits.delete(key);
        }
    }
    return { ...shop, benefits };
}

export function sameIdentifiers<T extends string | number>(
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
    offerId?: OfferId,
): MatchState {
    const self = editablePlayer(match, player);
    if (!self || typeof frozen !== "boolean") {
        return match;
    }
    const { shop } = self;
    const applies = (offer: Offer | null) =>
        offer && (offerId === undefined || offer.id === offerId) && offer.frozen !== frozen;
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
    if (!current || current.eliminatedRound !== null || !Number.isSafeInteger(offerId)) {
        return match;
    }
    const { shop } = current;
    const slot = shop.slots.findIndex((offer) => offer?.id === offerId);
    if (slot < 0 || (replacement && shop.slots[slot]!.product.type !== replacement.product.type)) {
        return match;
    }
    if (replacement) {
        assertNonnegativeSafeInteger(replacement.price, "offer price");
    }
    const slots = shop.slots.slice();
    let nextOfferId = shop.nextOfferId;
    slots[slot] = replacement && { ...replacement, id: nextOfferId++ as OfferId };
    return updatePlayer(match, player, (self) => ({
        ...self,
        shop: { ...shop, slots, nextOfferId },
    }));
}
