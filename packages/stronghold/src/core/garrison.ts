import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import type { BattleSettledContext } from "./battle/index.js";
import type { ChessId } from "./chess/chess.js";
import type { SoldContext } from "./chess/sale.js";
import { targetEffects, type PlayerEffectId } from "./effects.js";
import { dispatch, invokeAll, type Contribution, type Hook, type Invocation } from "./hook.js";
import { updatePlayer, type MatchState } from "./match.js";
import type { PlayerIndex } from "./player.js";
import type { PriceAdjustment, PurchaseContext, ShopRefreshedContext } from "./shop/index.js";

export type GarrisonSource =
    | { readonly chess: ChessId; readonly slot: number }
    | { readonly chess: ChessId; readonly effect: PlayerEffectId };

export interface GarrisonContext {
    readonly player: PlayerIndex;
    readonly source: GarrisonSource;
    readonly path: readonly { readonly player: PlayerIndex; readonly source: GarrisonSource }[];
    readonly retriggered: boolean;
}

export interface GarrisonDefinition {
    readonly id: string;
    readonly location?: "BOARD" | "BOARD_AND_BENCH";
    readonly contributions?: {
        readonly purchasePrice?: readonly Contribution<PurchaseContext, PriceAdjustment | null>[];
    };
    readonly hooks?: {
        readonly gain?: readonly Hook<GarrisonContext>[];
        readonly sold?: readonly Hook<SoldContext & GarrisonContext>[];
        readonly preparationStarted?: readonly Hook<GarrisonContext>[];
        readonly preparationFinished?: readonly Hook<GarrisonContext>[];
        readonly shopRefreshed?: readonly Hook<ShopRefreshedContext & GarrisonContext>[];
        readonly battleSettled?: readonly Hook<BattleSettledContext & GarrisonContext>[];
    };
}

export interface GarrisonBinding {
    readonly source: GarrisonSource;
    readonly definition: GarrisonDefinition;
}

export function garrisonsOf(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
): readonly GarrisonBinding[] {
    const self = match.players[player]?.inventory.chess.get(chess);
    if (!self) {
        return [];
    }
    const bindings: GarrisonBinding[] = (self.definition.garrisons ?? []).map(
        (definition, slot) => ({ source: { chess, slot }, definition }),
    );
    for (const effect of targetEffects(match, player, chess)) {
        const definition = effect.definition.garrison;
        if (definition) {
            bindings.push({ source: { chess, effect: effect.id }, definition });
        }
    }
    return bindings;
}

function current(
    match: MatchState,
    player: PlayerIndex,
    source: GarrisonSource,
): { definition: GarrisonDefinition; progress: number } | undefined {
    const self = match.players[player]!;
    if ("slot" in source) {
        const chess = self.inventory.chess.get(source.chess);
        const definition = chess?.definition.garrisons?.[source.slot];
        return chess && definition
            ? { definition, progress: chess.progress.get(source.slot) ?? 0 }
            : undefined;
    }
    const effect = self.effects.find(({ id }) => id === source.effect);
    if (
        effect?.target.type !== "CHESS" ||
        effect.target.chess !== source.chess ||
        !effect.definition.garrison
    ) {
        return undefined;
    }
    return { definition: effect.definition.garrison, progress: effect.progress };
}

function eligible(match: MatchState, player: PlayerIndex, binding: GarrisonBinding): boolean {
    const { formation } = match.players[player]!;
    const chess = binding.source.chess;
    return (
        formation.placements.some(
            ({ entry }) => entry.type === "OPERATOR" && entry.chess === chess,
        ) ||
        (binding.definition.location === "BOARD_AND_BENCH" &&
            formation.bench.some((entry) => entry?.type === "OPERATOR" && entry.chess === chess))
    );
}

function sameSource(a: GarrisonSource, b: GarrisonSource): boolean {
    return (
        a.chess === b.chess &&
        ("slot" in a ? "slot" in b && a.slot === b.slot : "effect" in b && a.effect === b.effect)
    );
}

export function collectGarrisons<C extends { readonly player: PlayerIndex }>(
    match: MatchState,
    context: C,
    hooks: (definition: GarrisonDefinition) => readonly Hook<C & GarrisonContext>[] | undefined,
): readonly Invocation[] {
    const { player } = context;
    const candidates: Invocation[] = [];
    for (const chess of match.players[player]!.inventory.chess.keys()) {
        for (const binding of garrisonsOf(match, player, chess)) {
            const entries = hooks(binding.definition);
            if (!entries?.length || !eligible(match, player, binding)) {
                continue;
            }
            const { source } = binding;
            candidates.push((state) =>
                dispatch(
                    state,
                    entries,
                    { ...context, source, path: [{ player, source }], retriggered: false },
                    (next) =>
                        current(next, player, source)?.definition === binding.definition &&
                        eligible(next, player, binding),
                ),
            );
        }
    }
    return candidates;
}

function collectTarget(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    timing: "gain" | "preparationFinished",
    { path, retriggered }: Pick<GarrisonContext, "path" | "retriggered">,
    only?: GarrisonSource,
): readonly Invocation[] {
    if (retriggered && match.players[player]?.inventory.pending.includes(chess)) {
        return [];
    }
    const candidates: Invocation[] = [];
    for (const { source, definition } of garrisonsOf(match, player, chess)) {
        if (
            (only && !sameSource(only, source)) ||
            path.some((prior) => prior.player === player && sameSource(prior.source, source))
        ) {
            continue;
        }
        const hooks = definition.hooks?.[timing];
        if (hooks?.length) {
            candidates.push((state) =>
                dispatch(
                    state,
                    hooks,
                    { player, source, path: [...path, { player, source }], retriggered },
                    (next) => current(next, player, source)?.definition === definition,
                ),
            );
        }
    }
    return candidates;
}

export function repeatGain(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    count: number,
): MatchState {
    const candidates = collectTarget(match, player, chess, "gain", {
        path: [],
        retriggered: false,
    });
    for (let i = 0; i < count; i++) {
        match = invokeAll(match, candidates);
    }
    return match;
}

export function executeGain(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    parent: GarrisonContext | null,
    only?: GarrisonSource,
): MatchState {
    const context = { path: parent?.path ?? [], retriggered: true };
    return invokeAll(match, collectTarget(match, player, chess, "gain", context, only));
}

export function executePreparationFinished(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    parent: GarrisonContext | null,
    only?: GarrisonSource,
): MatchState {
    const context = { path: parent?.path ?? [], retriggered: true };
    return invokeAll(
        match,
        collectTarget(match, player, chess, "preparationFinished", context, only),
    );
}

export function garrisonProgress(
    match: MatchState,
    { player, source }: Pick<GarrisonContext, "player" | "source">,
): number {
    return current(match, player, source)?.progress ?? 0;
}

export function setGarrisonProgress(
    match: MatchState,
    { player, source }: Pick<GarrisonContext, "player" | "source">,
    value: number,
): MatchState {
    assertFiniteNumber(value, "garrison progress");
    const binding = current(match, player, source);
    if (!binding || binding.progress === value) {
        return match;
    }
    return updatePlayer(match, player, (self) => {
        if ("effect" in source) {
            const effects = self.effects.map((effect) =>
                effect.id === source.effect ? { ...effect, progress: value } : effect,
            );
            return { ...self, effects };
        }
        const chess = new Map(self.inventory.chess);
        const owner = chess.get(source.chess)!;
        chess.set(source.chess, {
            ...owner,
            progress: new Map(owner.progress).set(source.slot, value),
        });
        return { ...self, inventory: { ...self.inventory, chess } };
    });
}
