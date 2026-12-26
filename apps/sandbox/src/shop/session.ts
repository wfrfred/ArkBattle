import { sample } from "arkbattle/core/common/rng.js";
import { shopCatalog } from "virtual:sandbox-shop";
import { catalog, loadOperator } from "../operators.js";
import type { OperatorSelection } from "../catalog.js";
import { configureScenario, type SandboxScenario } from "../scenario.js";
import type { ShopItem, ShopLevel, ShopOperator } from "./catalog.js";

export type Offer = ShopOperator | ShopItem;

export interface ShopSession {
    readonly seed: number;
    readonly funds: number;
    readonly level: ShopLevel;
    readonly frozen: boolean;
    readonly slots: readonly (Offer | null)[];
    readonly equipment: readonly (ShopItem | null)[];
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

export function openShop(seed: number, owned: readonly string[]): ShopSession {
    return restock(
        {
            seed,
            funds: 50,
            level: shopCatalog.levels[2]!,
            frozen: false,
            slots: [],
            equipment: Array<null>(shopCatalog.equipmentSlots).fill(null),
        },
        owned,
    );
}

export function restock(session: ShopSession, owned: readonly string[]): ShopSession {
    const { level, operatorCount, itemCount } = session.level;
    const slots = Array.from({ length: operatorCount + itemCount }, (_, i) =>
        session.frozen ? (session.slots[i] ?? null) : null,
    );
    const excluded = new Set(owned);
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
    const operatorStock = recruits.value.values();
    const itemStock = items.value.values();
    return {
        ...session,
        seed: items.state,
        frozen: false,
        slots: slots.map((offer, index) => {
            const stock = index < operatorCount ? operatorStock : itemStock;
            return offer ?? stock.next().value ?? null;
        }),
    };
}

export function refresh(session: ShopSession, owned: readonly string[]): ShopSession {
    if (session.funds < shopCatalog.refreshPrice) {
        return session;
    }
    return restock(
        { ...session, funds: session.funds - shopCatalog.refreshPrice, frozen: false },
        owned,
    );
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

export function purchaseBlock(
    session: ShopSession,
    offer: Offer,
    owned: readonly string[],
    space: boolean,
): string | null {
    if (session.funds < offer.price) {
        return "资金不足";
    }
    if ("operatorId" in offer) {
        if (owned.includes(offer.operatorId)) {
            return "已在编队";
        }
        if (!space) {
            return "整备区已满";
        }
    } else if (!session.equipment.includes(null)) {
        return "装备区已满";
    }
    return null;
}

export function purchase(
    session: ShopSession,
    slot: number,
    owned: readonly string[],
    space: boolean,
): ShopSession {
    const offer = session.slots[slot];
    if (!offer || purchaseBlock(session, offer, owned, space)) {
        return session;
    }
    const equipment = session.equipment.slice();
    if (!("operatorId" in offer)) {
        equipment[equipment.indexOf(null)] = offer;
    }
    return {
        ...session,
        equipment,
        funds: session.funds - offer.price,
        slots: session.slots.map((current, i) => (i === slot ? null : current)),
    };
}

export async function recruit(
    scenario: SandboxScenario,
    offer: ShopOperator,
): Promise<SandboxScenario> {
    const entry = await loadOperator(selection(offer));
    return configureScenario(scenario.options, [...scenario.plan.squad, entry]);
}

export function swapEquipment(session: ShopSession, from: number, to: number): ShopSession {
    const { equipment } = session;
    const source = equipment[from];
    const target = equipment[to];
    if (!source || target === undefined || from === to) {
        return session;
    }
    const slots = equipment.slice();
    slots[from] = target;
    slots[to] = source;
    return { ...session, equipment: slots };
}
