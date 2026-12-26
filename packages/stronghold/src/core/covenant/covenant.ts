import type { BattleSettledContext, CovenantResult } from "../battle/index.js";
import type { Chess, ChessId } from "../chess/chess.js";
import type { Contribution, Hook } from "../hook.js";
import type { PlayerIndex } from "../player.js";
import type { PreparationContext } from "../rules/round.js";
import type {
    PriceAdjustment,
    PurchaseContext,
    RefreshContext,
    RefreshRequirement,
    ShopRefreshedContext,
} from "../shop/index.js";

export type Covenant =
    | "YAN"
    | "SARGON"
    | "VICTORIA"
    | "KJERAG"
    | "AEGIR"
    | "SIRACUSA"
    | "KAZIMIERZ"
    | "URSUS"
    | "IBERIA"
    | "LEITHANIEN"
    | "PRECISION"
    | "SWIFTNESS"
    | "DEXTERITY"
    | "FORTITUDE"
    | "ASSISTANCE"
    | "RAID"
    | "INDOMITABLE"
    | "CONVERGENCE"
    | "ARCANE"
    | "SUPPORT_OPERATOR"
    | "SOLITUDE"
    | "MASTERY"
    | "HARMONY"
    | "FORESIGHT"
    | "MIRACLE"
    | "INVESTOR";

export interface CovenantState {
    readonly permanent: number;
    readonly temporary: number;
    readonly claimedMilestones: ReadonlySet<number>;
}

export interface CovenantTier {
    readonly count: number;
    readonly maxCount?: number;
    readonly layers?: number;
}

export interface ActiveCovenant extends CovenantState {
    readonly definition: CovenantDefinition;
    readonly members: readonly ChessId[];
    readonly naturalCount: number;
    readonly count: number;
    readonly layers: number;
    readonly tier: number;
}

export interface CovenantStatus extends ActiveCovenant {
    readonly active: boolean;
}

export interface CovenantMemberContext {
    readonly player: PlayerIndex;
    readonly chess: Chess;
    readonly memberships: readonly Covenant[];
    readonly onBoard: boolean;
    readonly covenant: Covenant;
}

export interface CovenantCountContext {
    readonly player: PlayerIndex;
    readonly source: ActiveCovenant;
    readonly target: CovenantStatus;
}

export interface CovenantBenefitContext extends CovenantMemberContext {
    readonly target: ActiveCovenant;
}

export interface GainCountContext {
    readonly player: PlayerIndex;
    readonly chess: ChessId;
    readonly covenant: ActiveCovenant;
}

export interface CovenantPreparationContext extends PreparationContext {
    readonly covenant: Covenant;
}

export interface CovenantSettledContext extends BattleSettledContext {
    readonly covenant: CovenantResult;
}

export interface LayersChangedContext {
    readonly player: PlayerIndex;
    readonly covenant: Covenant;
    readonly reason: "permanent" | "temporary";
    readonly before: CovenantState;
    readonly after: CovenantState;
    readonly newMilestones: readonly number[];
    readonly crossings: number;
}

export interface CovenantDefinition {
    readonly id: Covenant;
    readonly area?: "BOARD" | "BOARD_AND_DECK";
    readonly counts?: Contribution<CovenantMemberContext, boolean>;
    readonly countKey?: Contribution<CovenantMemberContext, string | number>;
    readonly tiers: readonly CovenantTier[];
    readonly benefits?: Contribution<CovenantBenefitContext, boolean>;
    readonly hideLayers?: boolean;
    readonly milestones?: readonly number[];
    readonly rewardInterval?: number;
    readonly rewardBasis?: "PERMANENT" | "TOTAL";
    readonly contributions?: {
        readonly countBonus?: readonly Contribution<CovenantCountContext, number>[];
        readonly conversion?: readonly Contribution<CovenantPreparationContext, number>[];
        readonly benefit?: readonly Contribution<
            CovenantBenefitContext & { readonly source: ActiveCovenant },
            boolean
        >[];
        readonly gainCount?: readonly Contribution<GainCountContext, number>[];
        readonly purchasePrice?: readonly Contribution<PurchaseContext, PriceAdjustment | null>[];
        readonly refresh?: readonly Contribution<RefreshContext, readonly RefreshRequirement[]>[];
    };
    readonly hooks?: {
        readonly preparationStarted?: readonly Hook<CovenantPreparationContext>[];
        readonly preparationFinished?: readonly Hook<CovenantPreparationContext>[];
        readonly shopRefreshed?: readonly Hook<ShopRefreshedContext>[];
        readonly layersChanged?: readonly Hook<LayersChangedContext>[];
        readonly battleSettled?: readonly Hook<CovenantSettledContext>[];
    };
}
