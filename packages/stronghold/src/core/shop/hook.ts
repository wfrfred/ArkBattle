import { key, type Hook } from "../hook.js";
import type { Candidates, Context, Page, Position, PriceContext, Product } from "./shop.js";

export type RefreshSource = "MANUAL" | "ROUND" | "RULE";

export interface RefreshContext extends Context {
    readonly source: RefreshSource;
}

export interface RefreshedContext extends RefreshContext {
    readonly page: Page;
}

export interface ManuallyRefreshedContext extends Context {
    readonly manualNumber: number;
    readonly price: number;
}

export interface PurchaseContext extends PriceContext {
    readonly position: Position;
    readonly price: number;
}

export interface PurchasedContext extends PurchaseContext {
    readonly delivery: Product;
}

export interface UpgradedContext extends Context {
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
