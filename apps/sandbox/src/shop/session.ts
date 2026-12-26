import { sample } from "arkbattle/core/common/rng.js";
import { shopCatalog } from "virtual:sandbox-shop";
import { catalog } from "../operators.js";
import type { OperatorSelection } from "../catalog.js";
import type { ShopItem, ShopLevel, ShopOperator } from "./catalog.js";

export type Offer = ShopOperator | ShopItem;

export interface ShopSession {
    readonly seed: number;
    readonly funds: number;
    readonly level: ShopLevel;
    readonly frozen: boolean;
    readonly slots: readonly (Offer | null)[];
    readonly recruits: readonly ShopOperator[];
    readonly equipment: readonly ShopItem[];
}

export const operators = new Map(catalog.map((operator) => [operator.id, operator]));

export function selection(offer: ShopOperator): OperatorSelection {
    const { operatorId, skillIndex, moduleId } = offer;
    const operator = operators.get(operatorId)!;
    return {
        ...operator.initial,
        skillIndex,
        skillLevel: operator.skills[skillIndex]!.levels.length,
        module: moduleId === null ? null : { id: moduleId, level: 3 },
    };
}

export function openShop(seed: number): ShopSession {
    return restock({
        seed,
        funds: 50,
        level: shopCatalog.levels[2]!,
        frozen: false,
        slots: [],
        recruits: [],
        equipment: [],
    });
}

export function restock(session: ShopSession): ShopSession {
    const { level, operatorCount, itemCount } = session.level;
    const slots = Array.from({ length: operatorCount + itemCount }, (_, i) =>
        session.frozen ? (session.slots[i] ?? null) : null,
    );
    const excluded = new Set(session.recruits.map((card) => card.operatorId));
    for (const offer of slots) {
        if (offer && "operatorId" in offer) {
            excluded.add(offer.operatorId);
        }
    }
    const recruits = sample(
        session.seed,
        shopCatalog.operators.filter((op) => op.tier <= level && !excluded.has(op.operatorId)),
        slots.slice(0, operatorCount).filter((offer) => !offer).length,
    );
    const items = sample(
        recruits.state,
        shopCatalog.items.filter((item) => item.tier <= level),
        slots.slice(operatorCount).filter((offer) => !offer).length,
    );
    const stock = [...recruits.value, ...items.value];
    return {
        ...session,
        seed: items.state,
        frozen: false,
        slots: slots.map((offer) => offer ?? stock.shift() ?? null),
    };
}

export function refresh(session: ShopSession): ShopSession {
    if (session.funds < shopCatalog.refreshPrice) {
        return session;
    }
    return restock({ ...session, funds: session.funds - shopCatalog.refreshPrice, frozen: false });
}

export function upgrade(session: ShopSession): ShopSession {
    const { level, operatorCount, upgradePrice } = session.level;
    if (upgradePrice === null || session.funds < upgradePrice) {
        return session;
    }
    const next = shopCatalog.levels[level]!;
    const slots = session.slots.slice(0, operatorCount);
    while (slots.length < next.operatorCount) {
        slots.push(null);
    }
    slots.push(...session.slots.slice(operatorCount));
    while (slots.length < next.operatorCount + next.itemCount) {
        slots.push(null);
    }
    return { ...session, level: next, funds: session.funds - upgradePrice, slots };
}

export function purchaseBlock(session: ShopSession, offer: Offer): string | null {
    if (session.funds < offer.price) {
        return "资金不足";
    }
    if ("operatorId" in offer) {
        if (session.recruits.length >= shopCatalog.benchSize) {
            return "候补区已满";
        }
    } else if (session.equipment.length >= shopCatalog.equipmentSlots) {
        return "装备区已满";
    }
    return null;
}

export function purchase(session: ShopSession, slot: number): ShopSession {
    const offer = session.slots[slot];
    if (!offer || purchaseBlock(session, offer)) {
        return session;
    }
    const inventory =
        "operatorId" in offer
            ? { recruits: [...session.recruits, offer] }
            : { equipment: [...session.equipment, offer] };
    return {
        ...session,
        ...inventory,
        funds: session.funds - offer.price,
        slots: session.slots.map((current, i) => (i === slot ? null : current)),
    };
}
