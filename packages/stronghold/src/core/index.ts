export {
    activePlayers,
    type RoundDefinition,
    type MatchDefinition,
    type MatchState,
    type Result,
} from "./match.js";

export * as pool from "./pool/index.js";

export type { Definition as PoolDefinition, State as PoolState } from "./pool/index.js";

export { startMatch, type StartInput } from "./initialize.js";

export {
    playerIndex,
    type PlayerIndex,
    type RoundStatistics,
    type PlayerState,
    type SelectedPlayer,
} from "./player.js";

export type {
    BountyDefinition,
    Bounty,
    EncounterEnemy,
    Encounter,
    MatchOutcome,
    MatchPhase,
} from "./phase.js";

export {
    preparationStarted,
    preparationFinished,
    battleSettled,
    type PreparationContext,
} from "./round/hook.js";

export { setReady, finishSpecialPreparation, lockFormation } from "./round/operations.js";

export type { Contribution } from "arkbattle/core/common/contribution.js";

export { key, type Hook } from "./hook.js";

export type { Restriction } from "./restriction.js";

export type { StrategyDefinition, StrategyState } from "./strategy.js";

export { ref, createRef, type Ref, type Identified, type Identity, type Phantom } from "./ref.js";

export {
    credit,
    scheduleIncome,
    setIncomeContribution,
    removeIncomeContribution,
    type IncomeAdjustment,
    type Income,
    type State as EconomyState,
    type IncomeContext,
} from "./economy.js";

export { sample } from "./random.js";

export {
    offerChoice,
    currentDecision,
    type ChoiceId,
    type Reward,
    type ChoiceResult,
    type ChoiceOption,
    type ChoiceInput,
    type PersonalChoice,
    type PersonalDecision,
    type SharedSelectionInput,
    type SharedSelection,
    confirmChoice,
    selectShared,
} from "./decision/index.js";

export {
    quoteCommand,
    useCommand,
    replaceCommand,
    setCommandCost,
    setCommandLevel,
    type CommandTarget,
    type CommandTargetType,
    type CommandContext,
    type CommandUsage,
    type CommandDefinition,
    type CommandState,
    type CommandQuote,
} from "./command.js";

export {
    installPlayerEffect,
    removePlayerEffect,
    activePlayerEffects,
    type PlayerEffectId,
    type EffectSource,
    type EffectTarget,
    type PlayerEffectDefinition,
    type ChessEffectDefinition,
    type EffectInput,
    type ChessEffect,
    type PlayerEffect,
    type BattleGrant,
} from "./effects.js";

export {
    executeGain,
    executePreparationFinished,
    garrisonsOf,
    garrisonProgress,
    setGarrisonProgress,
    type GarrisonSource,
    type GarrisonContext,
    type GarrisonTriggerContext,
    type GarrisonSoldContext,
    type GarrisonDefinition,
    type GarrisonBinding,
} from "./garrison.js";

export { operatorGained, promoted } from "./chess/hook.js";

export {
    acquireChess,
    setExchangeContribution,
    removeExchangeContribution,
    type Exchange,
    type GainCountContext,
    type GainCount,
    setGainCountContribution,
    removeGainCountContribution,
    copyChess,
    promoteChess,
    setSellPrice,
    getChessDetails,
    quoteSale,
    sell,
    sellChess,
    type Chess,
    type ChessDefinition,
    type ChessForm,
    type Input as ChessInput,
    type GoldenChessForm,
    type ChessId,
    type InventoryState,
    type PendingItem,
    type Tier,
    type OperatorGainedContext,
    type PromotedContext,
    type ChessDetails,
    type ChessLocation,
    type SaleContext,
    type SoldContext,
    type ExchangeContext,
    type ExchangeTerms,
    type ExchangeOption,
    type SaleQuote,
} from "./chess/index.js";

export { equipmentMerged } from "./equipment/hook.js";

export {
    acquireEquipment,
    upgradeEquipment,
    equip,
    confirmReplacement,
    destroyEquipment,
    consumeEquipment,
    equipmentProgress,
    setEquipmentProgress,
    type EquipmentId,
    type EquipmentForm,
    type Input as EquipmentInput,
    type EquipmentDefinitionId,
    type EquipmentSource,
    type EquipmentDefinition,
    type Equipment,
    type EquipmentContext,
    type EquipContext,
    type EquipmentReplacement,
    type Recipe,
    type EquipmentMergedContext,
} from "./equipment/index.js";

export {
    boardTile,
    remainingDeployments,
    listPlacements,
    move,
    previewMove,
    listSummons,
    type BoardDefinition,
    type BoardTile,
    type PlacementContext,
    type PlacementDefinition,
    type SummonDefinition,
    type FormationEntry,
    type FormationState,
    type Placement,
    type PlacementId,
    type BenchDestination,
    type FormationMove,
    type MovePreview,
    type SummonGroup,
} from "./formation/index.js";

export * as shop from "./shop/index.js";

export type {
    Product,
    Page as ShopPage,
    Position as ShopPosition,
    Slot as ShopSlot,
    State as ShopState,
    Definition as ShopDefinition,
    Level as ShopLevel,
} from "./shop/index.js";

export {
    activeCovenants,
    setCountBonusContribution,
    removeCountBonusContribution,
    setConversionContribution,
    removeConversionContribution,
    benefitsFrom,
    listCovenants,
    memberships,
    grantLayers,
    resolveLayers,
    type Covenant,
    type LayerBalance,
    type LayerKind,
    type CovenantState,
    type CovenantTier,
    type CovenantMembers,
    type CovenantStatus,
    type CovenantCandidate,
    type CovenantMemberContext,
    type CovenantCountContext,
    type CovenantBenefitContext,
    type CovenantPreparationContext,
    type CountBonus,
    type Conversion,
    type LayerState,
    type LayerRewards,
    type LayersChangedContext,
    type LayerRewardRule,
    type CovenantDefinition,
    type LayerBudget,
    type LayerGrantOptions,
} from "./covenant/index.js";

export {
    settleBatch,
    type VersionSet,
    type BattleRules,
    type BossDefinition,
    type LockedEquipment,
    type LockedChess,
    type CovenantBalance,
    type LockedCovenant,
    type LockedPlayer,
    type OperatorSnapshot,
    type SummonSnapshot,
    type Continuation,
    type PlannedEnemy,
    type LocalObjective,
    type ObjectiveResult,
    type BatchId,
    type BattleId,
    type PlannedBattle,
    type SharedObjectivePlan,
    type BattlePlan,
    type PlayerPerformance,
    type PlayerResult,
    type DefeatedEnemy,
    type LeakedEnemy,
    type ResolvedEnemy,
    type SharedObjectiveContribution,
    type SharedObjectiveResult,
    type BattleResult,
    type BatchResult,
    type CovenantResult,
    type SettledEnemy,
    type NormalSettlement,
    type BattleSettledContext,
} from "./battle/index.js";
