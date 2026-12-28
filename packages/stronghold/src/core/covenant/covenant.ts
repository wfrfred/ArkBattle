import type { Ref } from "../common/ref.js";
import {
    assert,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import type { BattleSettledContext, CovenantResult } from "../battle/index.js";
import type { Chess, ChessId } from "../chess/chess.js";
import type { Contribution, Hook } from "../hook.js";
import type { PlayerState } from "../player.js";
import type { PreparationContext } from "../rules/round.js";
import type {
    PurchaseAdjustment,
    PurchaseContext,
    RefreshContext,
    RefreshRequirement,
    ShopRefreshedContext,
} from "../shop/index.js";
import { layerLimit } from "./balance.js";

const covenantIds = [
    "YAN",
    "SARGON",
    "VICTORIA",
    "KJERAG",
    "AEGIR",
    "SIRACUSA",
    "KAZIMIERZ",
    "URSUS",
    "IBERIA",
    "LEITHANIEN",
    "PRECISION",
    "SWIFTNESS",
    "DEXTERITY",
    "FORTITUDE",
    "ASSISTANCE",
    "RAID",
    "INDOMITABLE",
    "CONVERGENCE",
    "ARCANE",
    "SUPPORT_OPERATOR",
    "SOLITUDE",
    "MASTERY",
    "HARMONY",
    "FORESIGHT",
    "MIRACLE",
    "INVESTOR",
] as const;

export type Covenant = (typeof covenantIds)[number];

export interface LayerBalance {
    readonly permanent: number;
    readonly temporary: number;
}

export type LayerKind = keyof LayerBalance;

export interface CovenantState extends LayerBalance {
    readonly claimedMilestones: ReadonlySet<number>;
}

export interface CovenantTier {
    readonly count: number;
    readonly maxCount: number | null;
    readonly layers: number;
}

export interface CovenantMembers {
    readonly definition: CovenantDefinition;
    readonly members: readonly ChessId[];
    readonly naturalCount: number;
}

export interface CovenantStatus extends CovenantMembers, CovenantState {
    readonly count: number;
    readonly layers: number;
    readonly tier: number;
}

export interface CovenantCandidate {
    readonly chess: Chess;
    readonly memberships: readonly Covenant[];
    readonly onBoard: boolean;
}

export interface CovenantMemberContext extends CovenantCandidate {
    readonly player: Ref<PlayerState>;
    readonly covenant: Covenant;
}

export interface CovenantCountContext {
    readonly player: Ref<PlayerState>;
    readonly source: CovenantMembers;
    readonly target: CovenantMembers;
}

export interface CovenantBenefitContext extends CovenantCandidate {
    readonly player: Ref<PlayerState>;
    readonly target: CovenantStatus;
}

export interface GainCountContext {
    readonly player: Ref<PlayerState>;
    readonly chess: Chess;
    readonly covenant: CovenantStatus;
}

export interface CovenantPreparationContext extends PreparationContext {
    readonly covenant: Covenant;
}

export interface CovenantSettledContext extends BattleSettledContext {
    readonly covenant: CovenantResult;
}

export interface LayerRewards {
    readonly newMilestones: readonly number[];
    readonly crossings: number;
}

export interface LayersChangedContext extends LayerRewards {
    readonly player: Ref<PlayerState>;
    readonly covenant: Covenant;
    readonly reason: LayerKind;
    readonly before: CovenantState;
    readonly after: CovenantState;
}

export interface LayerRewardRule {
    readonly milestones: readonly number[];
    readonly rewardBasis: "PERMANENT" | "TOTAL";
    readonly rewardInterval: number | null;
}

export interface CovenantDefinition extends LayerRewardRule {
    readonly id: Covenant;
    readonly area: "BOARD" | "BOARD_AND_BENCH";
    readonly counts?: Contribution<CovenantMemberContext, boolean>;
    readonly countKey?: Contribution<CovenantMemberContext, string | number>;
    readonly tiers: readonly CovenantTier[];
    readonly benefits?: (context: CovenantBenefitContext) => boolean;
    readonly extendsBenefits?: (
        context: CovenantBenefitContext & { readonly source: CovenantStatus },
    ) => boolean;
    readonly contributions?: {
        readonly countBonus?: readonly Contribution<CovenantCountContext, number>[];
        readonly conversion?: readonly Contribution<CovenantPreparationContext, number>[];
        readonly gainCount?: readonly Contribution<GainCountContext, number>[];
        readonly purchase?: readonly Contribution<PurchaseContext, PurchaseAdjustment | null>[];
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

function assertArray(value: unknown, name: string): void {
    assert(Array.isArray(value), `${name} must be an array`, TypeError);
}

function assertTiers(tiers: readonly CovenantTier[]): void {
    assertArray(tiers, "covenant tiers");
    assert(tiers.length > 0, "a covenant requires a tier", RangeError);
    let previous: CovenantTier | undefined;

    for (const tier of tiers) {
        const { count, maxCount, layers } = tier;
        assertNonnegativeSafeInteger(count, "covenant tier count");

        if (maxCount !== null) {
            assertNonnegativeSafeInteger(maxCount, "covenant tier maximum count");
            assert(maxCount >= count, "empty covenant count range", RangeError);
        }

        assertNonnegativeSafeInteger(layers, "covenant tier layers");
        assert(layers <= layerLimit, "unreachable covenant layer threshold", RangeError);

        if (previous) {
            assert(
                count > previous.count || (count === previous.count && layers > previous.layers),
                "covenant tiers must advance the count or layer threshold",
                RangeError,
            );
        }

        previous = tier;
    }
}

export function assertCovenants(definitions: readonly CovenantDefinition[]): void {
    assertArray(definitions, "covenants");
    const ids = new Set<Covenant>();

    for (const { id, area, tiers, milestones, rewardBasis, rewardInterval } of definitions) {
        assert(covenantIds.includes(id), "unknown covenant", RangeError);
        assert(!ids.has(id), "duplicate covenant definition", RangeError);
        ids.add(id);
        assert(["BOARD", "BOARD_AND_BENCH"].includes(area), "invalid covenant area", RangeError);
        assertTiers(tiers);
        assert(
            ["PERMANENT", "TOTAL"].includes(rewardBasis),
            "invalid covenant reward basis",
            RangeError,
        );

        if (rewardInterval !== null) {
            assertPositiveSafeInteger(rewardInterval, "covenant reward interval");
            assert(
                rewardInterval <= layerLimit,
                "unreachable covenant reward interval",
                RangeError,
            );
        }

        assertArray(milestones, "covenant milestones");
        const marks = new Set<number>();

        for (const mark of milestones) {
            assertPositiveSafeInteger(mark, "covenant milestone");
            assert(mark <= layerLimit, "unreachable covenant milestone", RangeError);
            assert(!marks.has(mark), "duplicate covenant milestone", RangeError);
            marks.add(mark);
        }
    }
}
