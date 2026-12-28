import type { Ref } from "../common/ref.js";
import type { BattleSettledContext } from "../battle/index.js";
import { activeCovenants } from "../covenant/index.js";
import { activePlayerEffects, type PlayerEffect, type PlayerEffectContext } from "../effects.js";
import { accessibleEquipment, locateEquipment } from "../equipment/inventory.js";
import { collectGarrisons, collectPreparationFinished } from "../garrison.js";
import { dispatch, invokeAll, invokeHook, type Hook, type Invocation } from "../hook.js";
import { activePlayers, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";

export interface PreparationContext {
    readonly player: Ref<PlayerState>;
}

type Timing = "preparationStarted" | "preparationFinished";

function equipmentCandidates(
    match: MatchState,
    player: Ref<PlayerState>,
    timing: Timing,
): readonly Invocation[] {
    const { inventory } = player.get(match)!;
    const candidates: Invocation[] = [];

    for (const { item, chess } of accessibleEquipment(inventory)) {
        const hooks = item.definition.hooks?.[timing];
        if (!hooks?.length) {
            continue;
        }

        const context = { player, equipment: item.id, chess };
        candidates.push((state) =>
            dispatch(
                state,
                hooks,
                context,
                (current) => locateEquipment(current, context) !== undefined,
            ),
        );
    }

    return candidates;
}

function effectCandidates<C extends { readonly player: Ref<PlayerState> }>(
    match: MatchState,
    context: C,
    hooks: (
        definition: PlayerEffect["definition"],
    ) => readonly Hook<C & PlayerEffectContext>[] | undefined,
): readonly Invocation[] {
    const { player } = context;
    const candidates: Invocation[] = [];

    for (const { id, definition, target } of activePlayerEffects(match, player)) {
        for (const hook of hooks(definition) ?? []) {
            candidates.push((state) => {
                const effect = activePlayerEffects(state, player).find(
                    (entry) =>
                        entry.id === id &&
                        (target.type !== "CHESS" ||
                            (entry.target.type === "CHESS" && entry.target.chess === target.chess)),
                );

                return effect ? invokeHook(state, hook, { ...context, effect }) : state;
            });
        }
    }

    return candidates;
}

function preparationCandidates(
    match: MatchState,
    player: Ref<PlayerState>,
    timing: Timing,
): readonly Invocation[] {
    const self = player.get(match)!;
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

    const garrisons =
        timing === "preparationFinished"
            ? collectPreparationFinished(match, player)
            : collectGarrisons(
                  match,
                  context,
                  (definition) => definition.hooks?.preparationStarted,
              );
    candidates.push(...garrisons);
    candidates.push(...equipmentCandidates(match, player, timing));
    candidates.push(
        ...effectCandidates(match, context, (definition) => definition.hooks?.[timing]),
    );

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
        const self = player.get(match)!;
        const strategy = self.strategy.definition.hooks?.battleSettled;
        if (strategy?.length) {
            candidates.push((state) => dispatch(state, strategy, context));
        }
        for (const covenant of context.covenants) {
            const definition = match.definition.covenants.find((d) => d.id === covenant.id)!;
            const hooks = definition.hooks?.battleSettled;
            if (hooks?.length) {
                candidates.push((state) => dispatch(state, hooks, { ...context, covenant }));
            }
        }

        candidates.push(
            ...collectGarrisons(match, context, (definition) => definition.hooks?.battleSettled),
        );
        candidates.push(
            ...effectCandidates(match, context, (definition) => definition.hooks?.battleSettled),
        );
    }

    return invokeAll(match, candidates);
}
