import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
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

export interface EffectInput {
    readonly definition: PlayerEffectDefinition;
    readonly target: EffectTarget;
    readonly lifetime: "MATCH" | "ROUND" | "NEXT_BATTLE";
    readonly amount: number;
    readonly source?: { readonly player: PlayerIndex; readonly chess?: ChessId };
}

export interface PlayerEffect extends EffectInput {
    readonly progress: number;
    readonly id: PlayerEffectId;
    readonly round: number;
}

export function installPlayerEffect(
    match: MatchState,
    player: PlayerIndex,
    input: EffectInput,
): MatchState {
    const self = match.players[player];
    if (
        !self ||
        self.eliminatedRound !== null ||
        (input.target.type === "CHESS" && !self.inventory.chess.has(input.target.chess))
    ) {
        return match;
    }
    if (input.lifetime === "NEXT_BATTLE" && !input.definition.battle) {
        throw new RangeError("a next battle effect must declare its battle scope");
    }
    const effect: PlayerEffect = {
        ...input,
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
    for (const effect of self.effects) {
        const { definition, target } = effect;
        if (!definition.battle) {
            continue;
        }
        if (target.type === "CHESS") {
            if (self.inventory.pending.includes(target.chess)) {
                continue;
            }
            if (
                definition.battle === "DEPLOYED" &&
                !self.formation.placements.some(
                    ({ entry }) => entry.type === "OPERATOR" && entry.chess === target.chess,
                )
            ) {
                continue;
            }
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
