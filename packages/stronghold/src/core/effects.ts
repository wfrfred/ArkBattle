import type { Ref } from "./common/ref.js";
import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { isPendingChess, type ChessId } from "./chess/chess.js";
import type { Covenant } from "./covenant/index.js";
import {
    enableGrantedGarrison,
    disableGrantedGarrison,
    type GarrisonDefinition,
} from "./garrison.js";
import type { MatchState } from "./match.js";
import type { PlayerIndex, PlayerState } from "./player.js";
import { battleSettled } from "./round/hook.js";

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
    if (input.lifetime === "NEXT_BATTLE" && !definition.battle) {
        throw new RangeError("a next battle effect must declare its battle scope");
    }
}

function active(self: PlayerState, { target }: PlayerEffect): boolean {
    if (target.type !== "CHESS") {
        return true;
    }

    return self.inventory.chess.has(target.chess) && !isPendingChess(self.inventory, target.chess);
}

export function assertEffectHooks(
    self: PlayerState,
    next: PlayerState,
    effect: PlayerEffect,
): void {
    if (effect.lifetime === "NEXT_BATTLE" && next.hooks !== self.hooks) {
        const previous = self.hooks.get(battleSettled);
        if (next.hooks.get(battleSettled).some((entry) => !previous.includes(entry))) {
            throw new RangeError("a next battle effect cannot listen for battle settlement");
        }
    }
}

function enable(self: PlayerState, effect: PlayerEffect): PlayerState {
    const next = effect.definition.onEnable?.(self, effect) ?? self;
    assertEffectHooks(self, next, effect);

    return next;
}

export function enableTarget(self: PlayerState, chess: ChessId): PlayerState {
    for (const effect of self.effects) {
        if (effect.target.type === "CHESS" && effect.target.chess === chess) {
            self = enable(self, effect);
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
    const self = player.get(match);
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

    let next: PlayerState = {
        ...self,
        effects: [...self.effects, effect],
        nextEffectId: self.nextEffectId + 1,
    };
    if (active(next, effect)) {
        next = enable(next, effect);

        if (targetsChess(effect)) {
            next = enableGrantedGarrison(next, effect);
        }
    }

    return replaceIn(match, ["players", player.index], next);
}

function removeEffects(self: PlayerState, remove: (effect: PlayerEffect) => boolean): PlayerState {
    let next = self;
    const effects: PlayerEffect[] = [];

    for (const effect of self.effects) {
        if (!remove(effect)) {
            effects.push(effect);
            continue;
        }
        if (active(self, effect)) {
            if (targetsChess(effect)) {
                next = disableGrantedGarrison(next, effect);
            }

            next = effect.definition.onDisable?.(next, effect) ?? next;
        }
    }

    return effects.length === self.effects.length ? self : { ...next, effects };
}

export function removePlayerEffect(
    match: MatchState,
    player: Ref<PlayerState>,
    id: PlayerEffectId,
): MatchState {
    const self = player.get(match)!;
    const next = removeEffects(self, (effect) => effect.id === id);

    return replaceIn(match, ["players", player.index], next);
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
    product: ChessId | null,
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
            return [{ ...effect, target: { type: "CHESS", chess: product } }];
        }

        return [];
    });

    return { ...next, effects };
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
