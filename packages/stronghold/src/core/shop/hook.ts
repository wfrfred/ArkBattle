import { key, type Hook } from "../hook.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import type { Candidates, Page, Position, Product } from "./shop.js";

export type RefreshSource = "MANUAL" | "ROUND" | "RULE";

export interface RefreshContext {
    readonly player: Ref<PlayerState>;
    readonly source: RefreshSource;
}

export interface RefreshedContext {
    readonly player: Ref<PlayerState>;
    readonly source: RefreshSource;
    readonly page: Page;
}

export interface ManuallyRefreshedContext {
    readonly player: Ref<PlayerState>;
    readonly manualNumber: number;
    readonly price: number;
}

export interface PurchaseContext {
    readonly player: Ref<PlayerState>;
    readonly product: Product;
    readonly position: Position;
    readonly price: number;
}

export interface PurchasedContext {
    readonly player: Ref<PlayerState>;
    readonly product: Product;
    readonly position: Position;
    readonly price: number;
    readonly delivery: Product;
}

export interface UpgradedContext {
    readonly player: Ref<PlayerState>;
    readonly previousLevel: number;
    readonly level: number;
    readonly price: number;
}

export const beforeDraw = key<Hook<RefreshContext, Candidates>>("shop.beforeDraw");

export const beforeStock = key<Hook<RefreshContext, Page>>("shop.beforeStock");

export const refreshed = key<Hook<RefreshedContext>>("shop.refreshed");

export const manuallyRefreshed = key<Hook<ManuallyRefreshedContext>>("shop.manuallyRefreshed");

export const beforeDelivery = key<Hook<PurchaseContext, Product>>("shop.beforeDelivery");

export const purchased = key<Hook<PurchasedContext>>("shop.purchased");

export const upgraded = key<Hook<UpgradedContext>>("shop.upgraded");
