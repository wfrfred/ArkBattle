import type { Ref } from "./common/ref.js";
import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { isPendingChess, type ChessId } from "./chess/chess.js";
import type { SoldContext } from "./chess/sale.js";
import {
    assertEffectHooks,
    targetEffects,
    type ChessEffect,
    type PlayerEffectId,
} from "./effects.js";
import { dispatchLocal, invokeAll, type Hook, type Invocation } from "./hook.js";
import type { MatchState } from "./match.js";
import type { PlayerState } from "./player.js";
import { preparationFinished } from "./round/hook.js";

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
    readonly gain?: readonly Hook<GarrisonTriggerContext>[];
    readonly sold?: readonly Hook<GarrisonSoldContext>[];
    readonly preparationFinished?: readonly Hook<GarrisonTriggerContext>[];
    readonly onEnable?: (self: PlayerState, source: GarrisonSource) => PlayerState;
    readonly onDisable?: (self: PlayerState, source: GarrisonSource) => PlayerState;
}

export interface GarrisonBinding {
    readonly source: GarrisonSource;
    readonly definition: GarrisonDefinition;
    readonly progress: number;
}

function grantedBinding(effect: ChessEffect): GarrisonBinding | null {
    const { garrison } = effect.definition;

    return (
        garrison && {
            source: { type: "GRANTED", chess: effect.target.chess, effect: effect.id },
            definition: garrison,
            progress: effect.progress,
        }
    );
}

function bindingsOf(self: PlayerState, chess: ChessId): readonly GarrisonBinding[] {
    const owner = self.inventory.chess.get(chess);
    if (!owner) {
        return [];
    }

    const bindings: GarrisonBinding[] = owner.form.garrisons.map((definition, slot) => ({
        source: { type: "INNATE", chess, slot },
        definition,
        progress: owner.progress.get(slot) ?? 0,
    }));

    for (const effect of targetEffects(self, chess)) {
        const binding = grantedBinding(effect);
        if (binding) {
            bindings.push(binding);
        }
    }

    return bindings;
}

export function garrisonsOf(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: ChessId,
): readonly GarrisonBinding[] {
    const self = player.get(match);

    return self ? bindingsOf(self, chess) : [];
}

function current(match: MatchState, { player, source }: GarrisonContext) {
    const self = player.get(match);
    const owner = self?.inventory.chess.get(source.chess);
    if (!self || !owner) {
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

    const grant = targetEffects(self, source.chess).find(({ id }) => id === source.effect);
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

function isEligible(self: PlayerState, binding: GarrisonBinding): boolean {
    const { formation, inventory } = self;
    const chess = binding.source.chess;
    if (isPendingChess(inventory, chess)) {
        return false;
    }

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

function sourceId(source: GarrisonSource): string {
    return source.type === "INNATE"
        ? `garrison/${source.chess}/innate/${source.slot}`
        : `garrison/${source.chess}/granted/${source.effect}`;
}

function triggerContext(
    host: GarrisonContext,
    path: readonly GarrisonContext[] = [],
    retriggered = false,
): GarrisonTriggerContext {
    return { ...host, path: [...path, host], retriggered };
}

function enable(self: PlayerState, { source, definition }: GarrisonBinding): PlayerState {
    const previous = self;
    if (definition.onEnable) {
        self = definition.onEnable(self, source);

        if (source.type === "GRANTED") {
            const effect = self.effects.find((item) => item.id === source.effect)!;
            assertEffectHooks(previous, self, effect);
        }
    }

    let hooks = self.hooks;

    for (const hook of definition.preparationFinished ?? []) {
        hooks = hooks.set(preparationFinished, {
            id: `${sourceId(source)}/${hook.id}`,
            priority: hook.priority,
            accepts: (match, { player }, current) =>
                hook.accepts?.(match, triggerContext({ player, source }), current) ?? true,
            invoke: (match, { player }, current) =>
                hook.invoke(match, triggerContext({ player, source }), current),
        });
    }

    return replaceIn(self, ["hooks"], hooks);
}

function disable(self: PlayerState, { source, definition }: GarrisonBinding): PlayerState {
    let hooks = self.hooks;

    for (const hook of definition.preparationFinished ?? []) {
        hooks = hooks.remove(preparationFinished, `${sourceId(source)}/${hook.id}`);
    }

    self = replaceIn(self, ["hooks"], hooks);

    return definition.onDisable?.(self, source) ?? self;
}

export function enableGarrisons(self: PlayerState, chess: ChessId): PlayerState {
    for (const binding of bindingsOf(self, chess)) {
        if (isEligible(self, binding)) {
            self = enable(self, binding);
        }
    }

    return self;
}

export function disableGarrisons(self: PlayerState, chess: ChessId): PlayerState {
    for (const binding of bindingsOf(self, chess)) {
        if (isEligible(self, binding)) {
            self = disable(self, binding);
        }
    }

    return self;
}

export function updateBoardGarrisons(previous: PlayerState, next: PlayerState): PlayerState {
    for (const { entry } of previous.formation.placements) {
        if (entry.type === "OPERATOR") {
            for (const binding of bindingsOf(previous, entry.chess)) {
                if (!isEligible(next, binding)) {
                    next = disable(next, binding);
                }
            }
        }
    }
    for (const { entry } of next.formation.placements) {
        if (entry.type === "OPERATOR") {
            for (const binding of bindingsOf(next, entry.chess)) {
                if (!isEligible(previous, binding)) {
                    next = enable(next, binding);
                }
            }
        }
    }

    return next;
}

export function enableGrantedGarrison(self: PlayerState, effect: ChessEffect): PlayerState {
    const binding = grantedBinding(effect);

    return binding && isEligible(self, binding) ? enable(self, binding) : self;
}

export function disableGrantedGarrison(self: PlayerState, effect: ChessEffect): PlayerState {
    const binding = grantedBinding(effect);

    return binding && isEligible(self, binding) ? disable(self, binding) : self;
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
        const hooks = definition[timing];
        if (
            !hooks?.length ||
            (typeof target !== "number" && !sameSource(target, source)) ||
            path.some((prior) => prior.player === player && sameSource(prior.source, source))
        ) {
            continue;
        }

        const qualifies = (state: MatchState) =>
            timing === "preparationFinished"
                ? isEligible(player.get(state)!, binding)
                : !retriggered || !isPendingChess(player.get(state)!.inventory, chess);
        if (!qualifies(match)) {
            continue;
        }

        const host = { player, source };
        const context = triggerContext(host, path, retriggered);
        candidates.push((state) =>
            dispatchLocal(
                state,
                hooks,
                context,
                (next) => current(next, host)?.definition === definition && qualifies(next),
            ),
        );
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
