import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { BattleSettledContext } from "./battle/index.js";
import { isPendingChess, type ChessId } from "./chess/chess.js";
import type { Covenant } from "./covenant/index.js";
import type { GarrisonDefinition } from "./garrison.js";
import type { Contribution, Hook } from "./hook.js";
import type { MatchState } from "./match.js";
import type { PlayerIndex, PlayerState } from "./player.js";
import type {
    PurchaseContext,
    PurchaseAdjustment,
    RefreshContext,
    RefreshRequirement,
} from "./shop/index.js";

export type PlayerEffectId = number & { readonly playerEffect: unique symbol };

export interface EffectSource {
    readonly player: PlayerIndex;
    readonly chess: ChessId | null;
}

type PlayerTarget =
    { readonly type: "PLAYER" } | { readonly type: "TILE"; readonly tile: TilePosition };

interface ChessTarget {
    readonly type: "CHESS";
    readonly chess: ChessId;
}

export type EffectTarget = PlayerTarget | ChessTarget;

export interface PlayerEffectContext {
    readonly player: PlayerIndex;
    readonly effect: PlayerEffect;
}

interface EffectBehavior {
    readonly id: string;
    readonly hooks?: {
        readonly preparationStarted?: readonly Hook<PlayerEffectContext>[];
        readonly preparationFinished?: readonly Hook<PlayerEffectContext>[];
        readonly battleSettled?: readonly Hook<BattleSettledContext & PlayerEffectContext>[];
    };
    readonly contributions?: {
        readonly purchase?: readonly Contribution<
            PurchaseContext & PlayerEffectContext,
            PurchaseAdjustment | null
        >[];
        readonly refresh?: readonly Contribution<
            RefreshContext & PlayerEffectContext,
            readonly RefreshRequirement[]
        >[];
    };
}

export interface PlayerEffectDefinition extends EffectBehavior {
    readonly battle: "HELD" | null;
    readonly inheritOnPromotion?: never;
    readonly garrison?: never;
    readonly covenant?: never;
}

export interface ChessEffectDefinition extends EffectBehavior {
    readonly battle: "HELD" | "DEPLOYED" | null;
    readonly inheritOnPromotion: boolean;
    readonly garrison: GarrisonDefinition | null;
    readonly covenant: Covenant | null;
}

interface EffectTerms {
    readonly lifetime: "MATCH" | "ROUND" | "NEXT_BATTLE";
    readonly amount: number;
    readonly source: EffectSource | null;
}

interface PlayerInput extends EffectTerms {
    readonly target: PlayerTarget;
    readonly definition: PlayerEffectDefinition;
}

interface ChessInput extends EffectTerms {
    readonly target: ChessTarget;
    readonly definition: ChessEffectDefinition;
}

export type EffectInput = PlayerInput | ChessInput;

interface EffectIdentity {
    readonly id: PlayerEffectId;
    readonly round: number;
}

export interface ChessEffect extends ChessInput, EffectIdentity {
    readonly progress: number;
}

export type PlayerEffect = (PlayerInput & EffectIdentity) | ChessEffect;

export interface BattleGrant {
    readonly id: PlayerEffectId;
    readonly definitionId: string;
    readonly target: EffectTarget;
    readonly amount: number;
    readonly round: number;
    readonly source: EffectSource | null;
}

function targetsChess(input: EffectInput): input is ChessInput {
    return input.target.type === "CHESS";
}

function validateEffect(match: MatchState, input: EffectInput): void {
    const { definition, source, target } = input;
    assertFiniteNumber(input.amount, "effect amount");

    if (
        source !== null &&
        (!Number.isSafeInteger(source.player) || !match.players[source.player])
    ) {
        throw new RangeError("unknown effect source player");
    }
    if (target.type === "TILE") {
        const { tile } = target;
        const { board } = match.definition;
        if (
            !Tile.is(tile) ||
            tile[0] < 0 ||
            tile[1] < 0 ||
            tile[0] >= board.columns ||
            tile[1] >= board.rows
        ) {
            throw new RangeError("invalid effect tile");
        }
    }
    if (input.lifetime === "NEXT_BATTLE") {
        if (!definition.battle) {
            throw new RangeError("a next battle effect must declare its battle scope");
        }
        if (
            definition.hooks?.battleSettled?.length ||
            definition.garrison?.hooks?.battleSettled?.length
        ) {
            throw new RangeError("a next battle effect cannot listen for battle settlement");
        }
    }
}

export function installPlayerEffect(
    match: MatchState,
    player: PlayerIndex,
    input: EffectInput,
): MatchState {
    validateEffect(match, input);
    const self = match.players[player];
    if (
        self?.eliminatedRound !== null ||
        (input.target.type === "CHESS" && !self.inventory.chess.has(input.target.chess))
    ) {
        return match;
    }

    const common = {
        id: self.nextEffectId as PlayerEffectId,
        round: match.round,
        amount: input.amount,
        lifetime: input.lifetime,
        source:
            input.source === null
                ? null
                : { player: input.source.player, chess: input.source.chess },
    };
    const effect: PlayerEffect = targetsChess(input)
        ? {
              ...common,
              definition: input.definition,
              target: { type: "CHESS", chess: input.target.chess },
              progress: 0,
          }
        : {
              ...common,
              definition: input.definition,
              target:
                  input.target.type === "TILE"
                      ? { type: "TILE", tile: [...input.target.tile] }
                      : { type: "PLAYER" },
          };

    return replaceIn(match, ["players", player], {
        ...self,
        effects: [...self.effects, effect],
        nextEffectId: self.nextEffectId + 1,
    });
}

function removeEffects(self: PlayerState, remove: (effect: PlayerEffect) => boolean): PlayerState {
    const effects = self.effects.filter((effect) => !remove(effect));

    return effects.length === self.effects.length ? self : { ...self, effects };
}

export function removePlayerEffect(
    match: MatchState,
    player: PlayerIndex,
    id: PlayerEffectId,
): MatchState {
    const self = match.players[player]!;
    const next = removeEffects(self, (effect) => effect.id === id);

    return replaceIn(match, ["players", player], next);
}

export function expireRoundEffects(self: PlayerState, round: number): PlayerState {
    return removeEffects(self, (effect) => effect.lifetime === "ROUND" && effect.round < round);
}

export function consumeBattleEffects(
    self: PlayerState,
    grants: readonly BattleGrant[],
): PlayerState {
    const used = new Set(grants.map((grant) => grant.id));

    return removeEffects(
        self,
        (effect) => effect.lifetime === "NEXT_BATTLE" && used.has(effect.id),
    );
}

export function activePlayerEffects(match: MatchState, player: PlayerIndex): Query<PlayerEffect> {
    const { effects, inventory } = match.players[player]!;

    return create(() => effects.values()).filter(
        ({ target }) =>
            target.type !== "CHESS" ||
            (inventory.chess.has(target.chess) && !isPendingChess(inventory, target.chess)),
    );
}

export function targetEffects(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
): readonly ChessEffect[] {
    return match.players[player]!.effects.filter(
        (effect): effect is ChessEffect => targetsChess(effect) && effect.target.chess === chess,
    );
}

export function additionalCovenants(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
): readonly Covenant[] {
    return targetEffects(match, player, chess).flatMap(
        ({ definition }) => definition.covenant ?? [],
    );
}

export function releaseTargets(
    effects: readonly PlayerEffect[],
    removed: ReadonlySet<ChessId>,
    product: ChessId | null,
): readonly PlayerEffect[] {
    return effects.flatMap<PlayerEffect>((effect) => {
        if (!targetsChess(effect) || !removed.has(effect.target.chess)) {
            return [effect];
        }
        if (product !== null && effect.definition.inheritOnPromotion) {
            return [{ ...effect, target: { type: "CHESS", chess: product } }];
        }

        return [];
    });
}

export function withBattleEffects(self: PlayerState): PlayerState {
    return removeEffects(self, ({ definition, target }) => {
        if (definition.battle === null) {
            return true;
        }

        return (
            target.type === "CHESS" &&
            definition.battle === "DEPLOYED" &&
            !self.formation.placements.some(
                ({ entry }) => entry.type === "OPERATOR" && entry.chess === target.chess,
            )
        );
    });
}

export function battleGrants(match: MatchState, player: PlayerIndex): readonly BattleGrant[] {
    return match.players[player]!.effects.map((effect) => ({
        id: effect.id,
        definitionId: effect.definition.id,
        target: effect.target,
        amount: effect.amount,
        round: effect.round,
        source: effect.source,
    }));
}
