import type { BattleSettledContext } from "./battle/index.js";
import type { PromotedContext } from "./chess/promotion.js";
import type { OperatorGainedContext } from "./chess/acquire.js";
import type { SaleContext, SaleDisposition } from "./chess/sale.js";
import type { CommandDefinition, CommandState } from "./command.js";
import type { IncomeContext } from "./economy.js";
import type { EquipmentMergedContext } from "./equipment/index.js";
import type { Contribution, Hook } from "./hook.js";
import type { PreparationContext } from "./rules/round.js";
import type {
    PriceAdjustment,
    PurchaseContext,
    PurchasedContext,
    RefreshContext,
    RefreshRequirement,
    ShopRefreshedContext,
    ShopUpgradedContext,
} from "./shop/index.js";

export interface StrategyHooks {
    readonly preparationStarted?: readonly Hook<PreparationContext>[];
    readonly preparationFinished?: readonly Hook<PreparationContext>[];
    readonly battleSettled?: readonly Hook<BattleSettledContext>[];
    readonly equipmentMerged?: readonly Hook<EquipmentMergedContext>[];
    readonly shopRefreshed?: readonly Hook<ShopRefreshedContext>[];
    readonly shopUpgraded?: readonly Hook<ShopUpgradedContext>[];
    readonly purchased?: readonly Hook<PurchasedContext>[];
    readonly operatorGained?: readonly Hook<OperatorGainedContext>[];
    readonly promoted?: readonly Hook<PromotedContext>[];
}

export interface StrategyDefinition {
    readonly id: string;
    readonly command: CommandDefinition | null;
    readonly hooks?: StrategyHooks;
    readonly contributions?: {
        readonly purchasePrice?: readonly Contribution<PurchaseContext, PriceAdjustment | null>[];
        readonly refresh?: readonly Contribution<RefreshContext, readonly RefreshRequirement[]>[];
        readonly sale?: Contribution<SaleContext, SaleDisposition>;
        readonly income?: Contribution<IncomeContext, number>;
    };
}

export interface StrategyState {
    readonly definition: StrategyDefinition;
    readonly command: CommandState | null;
}
