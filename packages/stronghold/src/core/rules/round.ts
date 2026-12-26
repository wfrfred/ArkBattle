import type { BattleSettledContext } from "../battle/index.js";
import { activeCovenants } from "../covenant/index.js";
import { activePlayerEffects } from "../effects.js";
import type { Equipment, EquipmentContext } from "../equipment/index.js";
import { collectGarrisons } from "../garrison.js";
import { dispatch, invokeAll, type Invocation } from "../hook.js";
import { activePlayers, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { ChessId } from "../chess/chess.js";

export interface PreparationContext {
    readonly player: PlayerIndex;
}

type Timing = "preparationStarted" | "preparationFinished";

function equipmentCandidates(
    match: MatchState,
    player: PlayerIndex,
    timing: Timing,
): readonly Invocation[] {
    const { inventory } = match.players[player]!;
    const candidates: Invocation[] = [];
    function collect(item: Equipment | null, chess: ChessId | null): void {
        const hooks = item?.definition.hooks?.[timing];
        if (!item || !hooks?.length) {
            return;
        }
        const context: EquipmentContext = { player, equipment: item.id, chess };
        candidates.push((state) =>
            dispatch(state, hooks, context, (current) => {
                const { inventory } = current.players[player]!;
                const slots =
                    chess === null ? inventory.equipment : inventory.chess.get(chess)?.equipment;
                return slots?.some((slot) => slot?.id === item.id) ?? false;
            }),
        );
    }
    for (const item of inventory.equipment) {
        collect(item, null);
    }
    for (const chess of inventory.chess.values()) {
        if (!inventory.pending.includes(chess.id)) {
            for (const item of chess.equipment) {
                collect(item, chess.id);
            }
        }
    }
    return candidates;
}

function preparationCandidates(
    match: MatchState,
    player: PlayerIndex,
    timing: Timing,
): readonly Invocation[] {
    const self = match.players[player]!;
    const context = { player };
    const candidates: Invocation[] = [];
    const strategy = self.strategy.definition.hooks?.[timing];
    if (strategy?.length) {
        candidates.push((state) => dispatch(state, strategy, context));
    }
    for (const { definition } of activeCovenants(match, player)) {
        const hooks = definition.hooks?.[timing];
        if (hooks?.length) {
            candidates.push((state) =>
                dispatch(state, hooks, { player, covenant: definition.id }, (current) =>
                    activeCovenants(current, player).some((c) => c.definition === definition),
                ),
            );
        }
    }
    candidates.push(
        ...collectGarrisons(match, context, (definition) => definition.hooks?.[timing]),
    );
    candidates.push(...equipmentCandidates(match, player, timing));
    for (const { id, definition } of activePlayerEffects(match, player)) {
        for (const hook of definition.hooks?.[timing] ?? []) {
            candidates.push((state) => {
                const effect = activePlayerEffects(state, player).find((entry) => entry.id === id);
                return effect ? dispatch(state, [hook], { player, effect }) : state;
            });
        }
    }
    return candidates;
}

export function notifyPreparation(match: MatchState, timing: Timing): MatchState {
    return invokeAll(
        match,
        activePlayers(match).flatMap((player) => preparationCandidates(match, player, timing)),
    );
}

export function notifyBattleSettled(
    match: MatchState,
    contexts: readonly BattleSettledContext[],
): MatchState {
    const candidates: Invocation[] = [];
    for (const context of contexts) {
        const { player } = context;
        const self = match.players[player]!;
        const strategy = self.strategy.definition.hooks?.battleSettled;
        if (strategy?.length) {
            candidates.push((state) => dispatch(state, strategy, context));
        }
        for (const covenant of context.covenants) {
            const definition = match.definition.covenantDefinitions!.find(
                (d) => d.id === covenant.id,
            )!;
            const hooks = definition.hooks?.battleSettled;
            if (hooks?.length) {
                candidates.push((state) => dispatch(state, hooks, { ...context, covenant }));
            }
        }
        candidates.push(
            ...collectGarrisons(match, context, (definition) => definition.hooks?.battleSettled),
        );
        for (const { id, definition } of activePlayerEffects(match, player)) {
            for (const hook of definition.hooks?.battleSettled ?? []) {
                candidates.push((state) => {
                    const effect = activePlayerEffects(state, player).find(
                        (entry) => entry.id === id,
                    );
                    return effect ? dispatch(state, [hook], { ...context, effect }) : state;
                });
            }
        }
    }
    return invokeAll(match, candidates);
}
