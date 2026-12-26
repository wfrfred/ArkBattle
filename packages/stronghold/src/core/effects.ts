import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { BattleSettledContext } from "./battle/index.js";
import type { ChessId } from "./chess/chess.js";
import type { Covenant } from "./covenant/index.js";
import type { GarrisonDefinition } from "./garrison.js";
import type { Contribution, Hook } from "./hook.js";
import { updatePlayer, type MatchState } from "./match.js";
import type { PlayerIndex } from "./player.js";
import type {
    PurchaseContext,
    PriceAdjustment,
    RefreshContext,
    RefreshRequirement,
} from "./shop/index.js";

export type PlayerEffectId = number & { readonly playerEffect: unique symbol };

export type EffectTarget =
    | { readonly type: "PLAYER" }
    | { readonly type: "CHESS"; readonly chess: ChessId }
    | { readonly type: "TILE"; readonly tile: TilePosition };

export interface PlayerEffectContext {
    readonly player: PlayerIndex;
    readonly effect: PlayerEffect;
}

export interface PlayerEffectDefinition {
    readonly id: string;
    readonly inheritOnPromotion?: boolean;
    readonly garrison?: GarrisonDefinition;
    readonly battle?: "DEPLOYED" | "HELD";
    readonly hooks?: {
        readonly preparationStarted?: readonly Hook<PlayerEffectContext>[];
        readonly preparationFinished?: readonly Hook<PlayerEffectContext>[];
        readonly battleSettled?: readonly Hook<BattleSettledContext & PlayerEffectContext>[];
    };
    readonly contributions?: {
        readonly covenant?: Covenant;
        readonly purchasePrice?: readonly Contribution<
            PurchaseContext & PlayerEffectContext,
            PriceAdjustment | null
        >[];
        readonly refresh?: readonly Contribution<
            RefreshContext & PlayerEffectContext,
            readonly RefreshRequirement[]
        >[];
    };
}

type ChessTarget = Extract<EffectTarget, { type: "CHESS" }>;

type GeneralEffectDefinition = PlayerEffectDefinition & {
    readonly garrison?: never;
    readonly battle?: "HELD";
    readonly inheritOnPromotion?: never;
};

type Assignment =
    | { readonly target: ChessTarget; readonly definition: PlayerEffectDefinition }
    | {
          readonly target: Exclude<EffectTarget, ChessTarget>;
          readonly definition: GeneralEffectDefinition;
      };

export type EffectInput = Assignment & {
    readonly lifetime: "MATCH" | "ROUND" | "NEXT_BATTLE";
    readonly amount: number;
    readonly source?: { readonly player: PlayerIndex; readonly chess?: ChessId };
};

export type PlayerEffect = EffectInput & {
    readonly progress: number;
    readonly id: PlayerEffectId;
    readonly round: number;
};

function allowsNonChessTarget(
    definition: PlayerEffectDefinition,
): definition is GeneralEffectDefinition {
    return (
        !definition.garrison &&
        definition.battle !== "DEPLOYED" &&
        definition.inheritOnPromotion === undefined
    );
}

function assignment(input: EffectInput): Assignment {
    const { definition, target } = input;
    if (target.type === "CHESS") {
        return { definition, target: { type: target.type, chess: target.chess } };
    }
    if (!allowsNonChessTarget(definition)) {
        throw new RangeError("this effect requires a chess target");
    }
    return {
        definition,
        target:
            target.type === "TILE"
                ? { type: target.type, tile: [...target.tile] }
                : { type: target.type },
    };
}

export function installPlayerEffect(
    match: MatchState,
    player: PlayerIndex,
    input: EffectInput,
): MatchState {
    const { definition, source, target } = input;
    assertFiniteNumber(input.amount, "effect amount");
    if (source && (!Number.isSafeInteger(source.player) || !match.players[source.player])) {
        throw new RangeError("unknown effect source player");
    }
    if (target.type === "TILE") {
        const { tile } = target;
        const { board } = match.definition;
        if (
            !Tile.is(tile) ||
            tile[0] < 0 ||
            tile[1] < 0 ||
            (board && (tile[0] >= board.columns || tile[1] >= board.rows))
        ) {
            throw new RangeError("invalid effect tile");
        }
    }
    const self = match.players[player];
    if (
        !self ||
        self.eliminatedRound !== null ||
        (target.type === "CHESS" && !self.inventory.chess.has(target.chess))
    ) {
        return match;
    }
    if (input.lifetime === "NEXT_BATTLE" && !definition.battle) {
        throw new RangeError("a next battle effect must declare its battle scope");
    }
    const effect: PlayerEffect = {
        ...assignment(input),
        amount: input.amount,
        lifetime: input.lifetime,
        ...(source && {
            source:
                source.chess === undefined
                    ? { player: source.player }
                    : { player: source.player, chess: source.chess },
        }),
        progress: 0,
        id: self.nextEffectId as PlayerEffectId,
        round: match.round,
    };
    return updatePlayer(match, player, (current) => ({
        ...current,
        effects: [...current.effects, effect],
        nextEffectId: current.nextEffectId + 1,
    }));
}

export function removePlayerEffect(
    match: MatchState,
    player: PlayerIndex,
    id: PlayerEffectId,
): MatchState {
    return updatePlayer(match, player, (self) => {
        const effects = self.effects.filter((effect) => effect.id !== id);
        return effects.length === self.effects.length ? self : { ...self, effects };
    });
}

export function activePlayerEffects(match: MatchState, player: PlayerIndex): Query<PlayerEffect> {
    const { effects, inventory } = match.players[player]!;
    return create(() => effects.values()).filter(
        ({ target }) =>
            target.type !== "CHESS" ||
            (inventory.chess.has(target.chess) && !inventory.pending.includes(target.chess)),
    );
}

export function targetEffects(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
): readonly PlayerEffect[] {
    return match.players[player]!.effects.filter(
        (effect) => effect.target.type === "CHESS" && effect.target.chess === chess,
    );
}

export function additionalCovenants(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
): readonly Covenant[] {
    return targetEffects(match, player, chess).flatMap(
        (effect) => effect.definition.contributions?.covenant ?? [],
    );
}

export function releaseTargets(
    effects: readonly PlayerEffect[],
    removed: ReadonlySet<ChessId>,
    product?: ChessId,
): readonly PlayerEffect[] {
    return effects.flatMap((effect) => {
        const { target } = effect;
        if (target.type !== "CHESS" || !removed.has(target.chess)) {
            return [effect];
        }
        if (product !== undefined && effect.definition.inheritOnPromotion) {
            return [{ ...effect, target: { ...target, chess: product } }];
        }
        return [];
    });
}

export interface BattleGrant {
    readonly id: PlayerEffectId;
    readonly definitionId: string;
    readonly target: EffectTarget;
    readonly amount: number;
    readonly round: number;
    readonly source: EffectInput["source"] | null;
}

export function battleGrants(match: MatchState, player: PlayerIndex): readonly BattleGrant[] {
    const self = match.players[player]!;
    const grants: BattleGrant[] = [];
    for (const effect of activePlayerEffects(match, player)) {
        const { definition, target } = effect;
        if (!definition.battle) {
            continue;
        }
        if (
            target.type === "CHESS" &&
            definition.battle === "DEPLOYED" &&
            !self.formation.placements.some(
                ({ entry }) => entry.type === "OPERATOR" && entry.chess === target.chess,
            )
        ) {
            continue;
        }
        grants.push({
            id: effect.id,
            definitionId: definition.id,
            target,
            amount: effect.amount,
            round: effect.round,
            source: effect.source ?? null,
        });
    }
    return grants;
}
