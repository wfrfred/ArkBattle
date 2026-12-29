export {
    initialize,
    isOperator,
    type Product,
    type Slot,
    type Page,
    type Position,
    type Level,
    type Definition,
    type State,
    type Context,
    type PurchaseContext,
    type PurchasePriceAdjustment,
    type Contributions,
} from "./shop.js";

export type {
    RefreshedContext,
    ManuallyRefreshedContext,
    PurchasedContext,
    UpgradedContext,
    Hooks,
} from "./hook.js";

export {
    getSlot,
    resolvePurchasePrice,
    resolveManualRefreshPrice,
    canPurchase,
    canManualRefresh,
    canUpgrade,
} from "./query.js";

export {
    setOperatorSlot,
    setEquipmentSlot,
    setFrozen,
    grantFreeRefreshes,
    discountUpgrade,
    upgrade,
} from "./operations.js";

export { refresh, manualRefresh } from "./refresh.js";

export { purchase, take } from "./purchase.js";
