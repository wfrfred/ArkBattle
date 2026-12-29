import { key, type Hook } from "../hook.js";
import type { Context, Page, Position, Product, PurchaseContext } from "./shop.js";

export interface RefreshedContext extends Context {
    readonly page: Page;
}

export interface ManuallyRefreshedContext extends Context {
    readonly manualNumber: number;
    readonly price: number;
}

export interface PurchasedContext extends PurchaseContext {
    readonly position: Position;
    readonly price: number;
    readonly delivery: Product;
}

export interface UpgradedContext extends Context {
    readonly previousLevel: number;
    readonly level: number;
    readonly price: number;
}

export const beforeStock = key<Hook<Context, Page>>("shop.beforeStock");

export const refreshed = key<Hook<RefreshedContext>>("shop.refreshed");

export const manuallyRefreshed = key<Hook<ManuallyRefreshedContext>>("shop.manuallyRefreshed");

export const purchased = key<Hook<PurchasedContext>>("shop.purchased");

export const upgraded = key<Hook<UpgradedContext>>("shop.upgraded");
