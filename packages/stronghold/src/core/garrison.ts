import type { Ref } from "./common/ref.js";
import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { BattleSettledContext } from "./battle/index.js";
import { isPendingChess, type ChessId } from "./chess/chess.js";
import type { SoldContext } from "./chess/sale.js";
import { targetEffects, type PlayerEffectId } from "./effects.js";
import { dispatch, invokeAll, type Hook, type Invocation } from "./hook.js";
import type { MatchState } from "./match.js";
import type { PlayerState } from "./player.js";
import type * as shop from "./shop/index.js";

export type GarrisonSource =
    | { readonly type: "INNATE"; readonly chess: ChessId; readonly slot: number }
    | { readonly type: "GRANTED"; readonly chess: ChessId; readonly effect: PlayerEffectId };

export interface GarrisonContext {
    readonly player: Ref<PlayerState>;
    readonly source: GarrisonSource;
}

export interface GarrisonTriggerContext extends GarrisonContext {
    readonly path: readonly GarrisonContext[];
    readonly retriggered: boolean;
}

export interface GarrisonSoldContext extends SoldContext, GarrisonContext {
    readonly progress: number;
}

export interface GarrisonDefinition {
    readonly id: string;
    readonly location: "BOARD" | "BOARD_AND_BENCH";
    readonly contributions?: shop.Contributions<GarrisonContext>;
    readonly hooks?: shop.Hooks<GarrisonContext> & {
        readonly gain?: readonly Hook<GarrisonTriggerContext>[];
        readonly sold?: readonly Hook<GarrisonSoldContext>[];
        readonly preparationStarted?: readonly Hook<GarrisonContext>[];
        readonly preparationFinished?: readonly Hook<GarrisonTriggerContext>[];
        readonly battleSettled?: readonly Hook<BattleSettledContext & GarrisonContext>[];
    };
}

export interface GarrisonBinding {
    readonly source: GarrisonSource;
    readonly definition: GarrisonDefinition;
    readonly progress: number;
}

export function garrisonsOf(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: ChessId,
): readonly GarrisonBinding[] {
    const owner = player.get(match)?.inventory.chess.get(chess);
    if (!owner) {
        return [];
    }

    const bindings: GarrisonBinding[] = owner.form.garrisons.map((definition, slot) => ({
        source: { type: "INNATE", chess, slot },
        definition,
        progress: owner.progress.get(slot) ?? 0,
    }));

    for (const effect of targetEffects(match, player, chess)) {
        const definition = effect.definition.garrison;
        if (definition) {
            bindings.push({
                source: { type: "GRANTED", chess, effect: effect.id },
                definition,
                progress: effect.progress,
            });
        }
    }

    return bindings;
}

function current(match: MatchState, { player, source }: GarrisonContext) {
    const owner = player.get(match)?.inventory.chess.get(source.chess);
    if (!owner) {
        return undefined;
    }
    if (source.type === "INNATE") {
        const { slot } = source;
        const definition = owner.form.garrisons[slot];
        if (!definition) {
            return undefined;
        }

        return {
            type: source.type,
            owner,
            slot,
            definition,
            progress: owner.progress.get(slot) ?? 0,
        } as const;
    }

    const grant = targetEffects(match, player, source.chess).find(({ id }) => id === source.effect);
    if (grant?.definition.garrison) {
        return {
            type: source.type,
            grant,
            definition: grant.definition.garrison,
            progress: grant.progress,
        } as const;
    }

    return undefined;
}

export function currentGarrison(match: MatchState, context: GarrisonContext) {
    return current(match, context)?.definition;
}

export function garrisonProgress(match: MatchState, context: GarrisonContext): number | null {
    return current(match, context)?.progress ?? null;
}

export function setGarrisonProgress(
    match: MatchState,
    context: GarrisonContext,
    value: number,
): MatchState {
    assertFiniteNumber(value, "garrison progress");
    const binding = current(match, context);
    if (!binding || binding.progress === value) {
        return match;
    }

    const { player } = context;
    const self = player.get(match)!;
    if (binding.type === "GRANTED") {
        const effects = self.effects.map((effect) =>
            effect.id === binding.grant.id ? { ...binding.grant, progress: value } : effect,
        );

        return replaceIn(match, ["players", player.index, "effects"], effects);
    }

    const { owner, slot } = binding;
    const progress = new Map(owner.progress).set(slot, value);
    const chess = new Map(self.inventory.chess).set(owner.id, { ...owner, progress });

    return replaceIn(match, ["players", player.index, "inventory", "chess"], chess);
}

export function eligible(
    match: MatchState,
    player: Ref<PlayerState>,
    binding: GarrisonBinding,
): boolean {
    const { formation } = player.get(match)!;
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
        (a.type === "INNATE"
            ? b.type === "INNATE" && a.slot === b.slot
            : b.type === "GRANTED" && a.effect === b.effect)
    );
}

export function collectGarrisons<C extends { readonly player: Ref<PlayerState> }>(
    match: MatchState,
    context: C,
    hooks: (definition: GarrisonDefinition) => readonly Hook<C & GarrisonContext>[] | undefined,
): readonly Invocation[] {
    const { player } = context;
    const candidates: Invocation[] = [];

    for (const chess of player.get(match)!.inventory.chess.keys()) {
        for (const binding of garrisonsOf(match, player, chess)) {
            const entries = hooks(binding.definition);
            if (!entries?.length || !eligible(match, player, binding)) {
                continue;
            }

            const host = { ...context, source: binding.source };
            candidates.push((state) =>
                dispatch(
                    state,
                    entries,
                    host,
                    (next) =>
                        current(next, host)?.definition === binding.definition &&
                        eligible(next, player, binding),
                ),
            );
        }
    }

    return candidates;
}

function collectTarget(
    match: MatchState,
    player: Ref<PlayerState>,
    target: ChessId | GarrisonSource,
    timing: "gain" | "preparationFinished",
    path: readonly GarrisonContext[],
    retriggered: boolean,
): readonly Invocation[] {
    const chess = typeof target === "number" ? target : target.chess;
    const candidates: Invocation[] = [];

    for (const binding of garrisonsOf(match, player, chess)) {
        const { source, definition } = binding;
        const hooks = definition.hooks?.[timing];
        if (
            !hooks?.length ||
            (typeof target !== "number" && !sameSource(target, source)) ||
            path.some((prior) => prior.player === player && sameSource(prior.source, source))
        ) {
            continue;
        }

        const qualifies = (state: MatchState) =>
            timing === "preparationFinished"
                ? eligible(state, player, binding)
                : !retriggered || !isPendingChess(player.get(state)!.inventory, chess);
        if (!qualifies(match)) {
            continue;
        }

        const host = { player, source };
        const context = { ...host, path: [...path, host], retriggered };
        candidates.push((state) =>
            dispatch(
                state,
                hooks,
                context,
                (next) => current(next, host)?.definition === definition && qualifies(next),
            ),
        );
    }

    return candidates;
}

export function collectPreparationFinished(
    match: MatchState,
    player: Ref<PlayerState>,
): readonly Invocation[] {
    const candidates: Invocation[] = [];

    for (const chess of player.get(match)!.inventory.chess.keys()) {
        candidates.push(...collectTarget(match, player, chess, "preparationFinished", [], false));
    }

    return candidates;
}

export function repeatGain(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: ChessId,
    count: number,
): MatchState {
    const candidates = collectTarget(match, player, chess, "gain", [], false);

    for (let i = 0; i < count; i++) {
        match = invokeAll(match, candidates);
    }

    return match;
}

export function executeGain(
    match: MatchState,
    player: Ref<PlayerState>,
    target: ChessId | GarrisonSource,
    parent: GarrisonTriggerContext | null,
): MatchState {
    return invokeAll(match, collectTarget(match, player, target, "gain", parent?.path ?? [], true));
}

export function executePreparationFinished(
    match: MatchState,
    player: Ref<PlayerState>,
    target: ChessId | GarrisonSource,
    parent: GarrisonTriggerContext | null,
): MatchState {
    return invokeAll(
        match,
        collectTarget(match, player, target, "preparationFinished", parent?.path ?? [], true),
    );
}
