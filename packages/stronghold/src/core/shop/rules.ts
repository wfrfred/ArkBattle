import type { ChessDefinition } from "../chess/chess.js";
import type { Ref } from "../common/ref.js";
import type { PlayerEffectId } from "../effects.js";
import type { Contribution, Hook } from "../hook.js";
import type { PlayerState } from "../player.js";
import type { Page, Position, Product } from "./shop.js";

export interface Context {
    readonly player: Ref<PlayerState>;
}

export interface PurchaseContext extends Context {
    readonly product: Product;
}

export type PurchasePriceAdjustment = { readonly consume: PlayerEffectId | null } & (
    | { readonly type: "PRICE"; readonly price: number }
    | { readonly type: "DISCOUNT"; readonly amount: number }
);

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

export interface Contributions<C extends Context> {
    readonly purchasePrice?: readonly Contribution<
        C & PurchaseContext,
        PurchasePriceAdjustment | null
    >[];
    readonly purchaseUpgrade?: readonly Contribution<C & PurchaseContext, PlayerEffectId | null>[];
    readonly specialRefresh?: readonly Contribution<C, boolean>[];
    readonly operatorEligible?: readonly Contribution<
        C & { readonly definition: ChessDefinition },
        boolean
    >[];
}

export interface Hooks<C extends Context> {
    readonly beforeStock?: readonly Hook<C, Page>[];
    readonly refreshed?: readonly Hook<C & RefreshedContext>[];
    readonly manuallyRefreshed?: readonly Hook<C & ManuallyRefreshedContext>[];
    readonly purchased?: readonly Hook<C & PurchasedContext>[];
    readonly upgraded?: readonly Hook<C & UpgradedContext>[];
}
