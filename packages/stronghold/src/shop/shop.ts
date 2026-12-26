import type { ChessDefinition } from "../chess/chess.js";
import type { EquipmentDefinition } from "../equipment/equipment.js";

export type Product =
    | { readonly type: "OPERATOR"; readonly definition: ChessDefinition }
    | { readonly type: "EQUIPMENT"; readonly definition: EquipmentDefinition };

export interface Offer {
    readonly product: Product;
    readonly price: number;
    readonly frozen: boolean;
}

export interface ShopState {
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly refreshPrice: number;
    readonly freeRefreshes: number;
    readonly specialRefreshes: number;
    readonly slots: readonly (Offer | null)[];
}
