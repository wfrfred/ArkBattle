import type { Ref } from "./ref.js";
import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { Chess, ChessId } from "./chess/chess.js";
import { contains } from "arkbattle/core/battlefield/map/map.js";
import { findChess, findPlacedChess } from "./board/query.js";
import type { Covenant } from "./covenant/index.js";
import { initialize as createGarrison, transfer, type Garrison } from "./garrison/garrison.js";
import { enableGarrison, disableGarrison } from "./garrison/operations.js";
import type { MatchState } from "./match.js";
import type { PlayerIndex, PlayerState } from "./player.js";

export type PlayerEffectId = number & { readonly playerEffect: unique symbol };

export interface EffectSource {
    readonly player: Ref<PlayerState>;
    readonly chess: ChessId | null;
}

type PlayerTarget =
    { readonly type: "PLAYER" } | { readonly type: "TILE"; readonly tile: TilePosition };

interface ChessTarget {
    readonly type: "CHESS";
    readonly chess: ChessId;
}

export type EffectTarget = PlayerTarget | ChessTarget;

interface EffectBehavior {
    readonly id: string;
    readonly onEnable?: (self: PlayerState, effect: PlayerEffect) => PlayerState;
    readonly onDisable?: (self: PlayerState, effect: PlayerEffect) => PlayerState;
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
    readonly garrison: Garrison["definition"] | null;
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
    readonly garrison: Garrison | null;
}

export type PlayerEffect =
    (PlayerInput & EffectIdentity & { readonly garrison?: never }) | ChessEffect;

export interface BattleGrant {
    readonly id: PlayerEffectId;
    readonly definitionId: string;
    readonly target: EffectTarget;
    readonly amount: number;
    readonly round: number;
    readonly source: { readonly player: PlayerIndex; readonly chess: ChessId | null } | null;
}

function targetsChess(input: EffectInput): input is ChessInput {
    return input.target.type === "CHESS";
}

function validateEffect(match: MatchState, input: EffectInput): void {
    const { definition, source, target } = input;
    assertFiniteNumber(input.amount, "effect amount");

    if (source !== null && !source.player.get(match)) {
        throw new RangeError("unknown effect source player");
    }
    if (target.type === "TILE" && !contains(match.definition.board.battlefield.map, target.tile)) {
        throw new RangeError("invalid effect tile");
    }
    if (input.lifetime === "NEXT_BATTLE" && !definition.battle) {
        throw new RangeError("a next battle effect must declare its battle scope");
    }
}

function active(self: PlayerState, { target }: PlayerEffect): boolean {
    if (target.type !== "CHESS") {
        return true;
    }

    return findPlacedChess(self.board, target.chess) !== undefined;
}

export function enableTarget(self: PlayerState, chess: ChessId): PlayerState {
    for (const effect of self.effects) {
        if (effect.target.type === "CHESS" && effect.target.chess === chess) {
            self = effect.definition.onEnable?.(self, effect) ?? self;
        }
    }

    return self;
}

export function installPlayerEffect(
    match: MatchState,
    player: Ref<PlayerState>,
    input: EffectInput,
): MatchState {
    validateEffect(match, input);
    const self = player.get(match)!;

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
    let effect: PlayerEffect;
    if (targetsChess(input)) {
        const host = findChess(self.board, input.target.chess);
        if (!host) {
            return match;
        }

        const { garrison } = input.definition;
        effect = {
            ...common,
            definition: input.definition,
            target: { type: "CHESS", chess: input.target.chess },
            garrison: garrison
                ? createGarrison(match, host.ref, { type: "GRANTED", effect: common.id }, garrison)
                : null,
        };
    } else {
        effect = {
            ...common,
            definition: input.definition,
            target:
                input.target.type === "TILE"
                    ? { type: "TILE", tile: [...input.target.tile] }
                    : { type: "PLAYER" },
        };
    }

    let next: PlayerState = {
        ...self,
        effects: [...self.effects, effect],
        nextEffectId: self.nextEffectId + 1,
    };
    if (active(next, effect)) {
        next = effect.definition.onEnable?.(next, effect) ?? next;
    }

    match = replaceIn(match, ["players", player.index], next);

    return effect.garrison ? enableGarrison(match, effect.garrison.ref) : match;
}

export function removePlayerEffect(
    match: MatchState,
    player: Ref<PlayerState>,
    id: PlayerEffectId,
): MatchState {
    const self = player.get(match)!;
    const effect = self.effects.find((item) => item.id === id);
    if (!effect) {
        return match;
    }

    if (active(self, effect)) {
        if (effect.garrison) {
            match = disableGarrison(match, effect.garrison);
        }
        if (effect.definition.onDisable) {
            const updated = effect.definition.onDisable(player.get(match)!, effect);
            match = replaceIn(match, ["players", player.index], updated);
        }
    }

    const remaining = player.get(match)!.effects.filter((item) => item.id !== id);

    return replaceIn(match, ["players", player.index, "effects"], remaining);
}

export function expireRoundEffects(match: MatchState, player: Ref<PlayerState>): MatchState {
    for (const effect of player.get(match)!.effects) {
        if (effect.lifetime === "ROUND" && effect.round < match.round) {
            match = removePlayerEffect(match, player, effect.id);
        }
    }

    return match;
}

export function consumeBattleEffects(
    match: MatchState,
    player: Ref<PlayerState>,
    grants: readonly BattleGrant[],
): MatchState {
    const used = new Set(grants.map((grant) => grant.id));

    for (const effect of player.get(match)!.effects) {
        if (effect.lifetime === "NEXT_BATTLE" && used.has(effect.id)) {
            match = removePlayerEffect(match, player, effect.id);
        }
    }

    return match;
}

export function activePlayerEffects(
    match: MatchState,
    player: Ref<PlayerState>,
): Query<PlayerEffect> {
    const self = player.get(match)!;

    return create(() => self.effects.values()).filter((effect) => active(self, effect));
}

export function targetEffects(self: PlayerState, chess: ChessId): readonly ChessEffect[] {
    return self.effects.filter(
        (effect): effect is ChessEffect => targetsChess(effect) && effect.target.chess === chess,
    );
}

export function additionalCovenants(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: ChessId,
): readonly Covenant[] {
    return targetEffects(player.get(match)!, chess).flatMap(
        ({ definition }) => definition.covenant ?? [],
    );
}

export function releaseTargets(
    self: PlayerState,
    removed: ReadonlySet<ChessId>,
    product: Ref<Chess> | null,
): PlayerState {
    let next = self;
    const effects = self.effects.flatMap<PlayerEffect>((effect) => {
        if (!targetsChess(effect) || !removed.has(effect.target.chess)) {
            return [effect];
        }
        if (active(self, effect)) {
            next = effect.definition.onDisable?.(next, effect) ?? next;
        }
        if (product !== null && effect.definition.inheritOnPromotion) {
            return [
                {
                    ...effect,
                    target: { type: "CHESS", chess: product.id },
                    garrison: effect.garrison && transfer(effect.garrison, product),
                },
            ];
        }

        return [];
    });

    return { ...next, effects };
}

export function withBattleEffects(match: MatchState): MatchState {
    // 只在锁阵用的分支撤销未入选的效果及其贡献，原对局继续持有它们。
    for (const { ref, board, effects } of match.players) {
        for (const { id, definition, target } of effects) {
            if (definition.battle === "HELD") {
                continue;
            }

            if (
                definition.battle === "DEPLOYED" &&
                target.type === "CHESS" &&
                board.placements.some(
                    ({ unit }) => unit.type === "OPERATOR" && unit.chess.id === target.chess,
                )
            ) {
                continue;
            }

            match = removePlayerEffect(match, ref, id);
        }
    }

    return match;
}

export function battleGrants(match: MatchState, player: Ref<PlayerState>): readonly BattleGrant[] {
    return player.get(match)!.effects.map((effect) => ({
        id: effect.id,
        definitionId: effect.definition.id,
        target: effect.target,
        amount: effect.amount,
        round: effect.round,
        source: effect.source && { player: effect.source.player.index, chess: effect.source.chess },
    }));
}
