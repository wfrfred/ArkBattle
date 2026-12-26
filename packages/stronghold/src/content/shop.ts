import type { ShopDefinition, ShopLevel } from "../core/index.js";

export const shopLevels: readonly ShopLevel[] = [
    { operatorSlots: 3, equipmentSlots: 1, upgradePrice: 5 },
    { operatorSlots: 4, equipmentSlots: 1, upgradePrice: 8 },
    { operatorSlots: 4, equipmentSlots: 1, upgradePrice: 11 },
    { operatorSlots: 5, equipmentSlots: 1, upgradePrice: 12 },
    { operatorSlots: 5, equipmentSlots: 1, upgradePrice: 13 },
    { operatorSlots: 5, equipmentSlots: 1, upgradePrice: null },
];

export const operatorPrices: ShopDefinition["operatorPrices"] = {
    1: 2,
    2: 3,
    3: 3,
    4: 3,
    5: 4,
    6: 4,
};
