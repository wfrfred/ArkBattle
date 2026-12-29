import type { BattleSettledContext } from "./battle/index.js";
import type { PromotedContext } from "./chess/promotion.js";
import type { OperatorGainedContext } from "./chess/acquire.js";
import type { ExchangeContext, ExchangeTerms } from "./chess/sale.js";
import type { CommandDefinition, CommandState } from "./command.js";
import type { IncomeContext } from "./economy.js";
import type { EquipmentMergedContext } from "./equipment/index.js";
import type { Contribution } from "./common/contribution.js";
import type { Hook } from "./hook.js";
import type { PreparationContext } from "./round/hook.js";
import type * as shop from "./shop/index.js";

export interface StrategyHooks extends shop.Hooks<shop.Context> {
    readonly preparationStarted?: readonly Hook<PreparationContext>[];
    readonly preparationFinished?: readonly Hook<PreparationContext>[];
    readonly battleSettled?: readonly Hook<BattleSettledContext>[];
    readonly equipmentMerged?: readonly Hook<EquipmentMergedContext>[];
    readonly operatorGained?: readonly Hook<OperatorGainedContext>[];
    readonly promoted?: readonly Hook<PromotedContext>[];
}

export interface StrategyDefinition {
    readonly id: string;
    readonly initialCommand: CommandDefinition | null;
    readonly hooks?: StrategyHooks;
    readonly contributions?: shop.Contributions<shop.Context> & {
        readonly exchange?: Contribution<ExchangeContext, ExchangeTerms | null>;
        readonly income?: Contribution<IncomeContext, number>;
    };
}

export interface StrategyState {
    readonly definition: StrategyDefinition;
    readonly command: CommandState | null;
}
