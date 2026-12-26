export interface ShopCatalog {
    readonly levels: readonly ShopLevel[];
    readonly refreshPrice: number;
    readonly benchSize: number;
    readonly equipmentSlots: number;
    readonly operators: readonly ShopOperator[];
    readonly items: readonly ShopItem[];
}

export interface ShopLevel {
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly operatorCount: number;
    readonly itemCount: number;
}

export interface ShopOperator {
    readonly id: string;
    readonly operatorId: string;
    readonly skillIndex: number;
    readonly moduleId: string | null;
    readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
    readonly price: number;
    readonly bonds: readonly { readonly id: string; readonly name: string }[];
    readonly description: string;
}

export interface ShopItem {
    readonly id: string;
    readonly iconId: string;
    readonly name: string;
    readonly tier: number;
    readonly price: number;
    readonly description: string;
}
