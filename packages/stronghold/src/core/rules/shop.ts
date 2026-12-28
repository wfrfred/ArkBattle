import type { ChessDefinition } from "../chess/chess.js";
import type { Ref } from "../common/ref.js";
import { activeCovenants } from "../covenant/index.js";
import { activePlayerEffects, resolveActiveEffect } from "../effects.js";
import { accessibleEquipment, locateEquipment } from "../equipment/inventory.js";
import { currentGarrison, eligible, garrisonsOf, type GarrisonContext } from "../garrison.js";
import { invokeHook, ordered, type Hook } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Context, Contributions, Hooks, PurchaseContext } from "../shop/rules.js";

interface Source<C extends Context> {
    readonly contributions?: Contributions<C>;
    readonly hooks?: Hooks<C>;
}

function collect<T>(
    match: MatchState,
    player: Ref<PlayerState>,
    select: <C extends Context>(
        source: Source<C>,
        context: C,
        resolve: (current: MatchState) => C | undefined,
    ) => readonly T[],
): T[] {
    const { strategy, inventory } = player.get(match)!;
    const owner = { player };
    const result = [...select(strategy.definition, owner, () => owner)];

    for (const { definition } of activeCovenants(match, player)) {
        result.push(
            ...select(definition, owner, (state) =>
                activeCovenants(state, player).some((entry) => entry.definition === definition)
                    ? owner
                    : undefined,
            ),
        );
    }

    for (const chess of inventory.chess.keys()) {
        for (const binding of garrisonsOf(match, player, chess)) {
            if (!eligible(match, player, binding)) {
                continue;
            }

            const context: GarrisonContext = { player, source: binding.source };
            result.push(
                ...select(binding.definition, context, (state) =>
                    eligible(state, player, binding) &&
                    currentGarrison(state, context) === binding.definition
                        ? context
                        : undefined,
                ),
            );
        }
    }

    for (const { item, chess } of accessibleEquipment(inventory)) {
        const context = { player, equipment: item.id, chess };
        result.push(
            ...select(item.form, context, (state) =>
                locateEquipment(state, context) ? context : undefined,
            ),
        );
    }

    for (const effect of activePlayerEffects(match, player)) {
        result.push(
            ...select(effect.definition, { player, effect }, (state) => {
                const current = resolveActiveEffect(state, player, effect);

                return current && { player, effect: current };
            }),
        );
    }

    return result;
}

export function purchaseAdjustments(match: MatchState, { player, product }: PurchaseContext) {
    const changes = collect(match, player, ({ contributions }, context) =>
        (contributions?.purchasePrice ?? []).map((resolve) =>
            resolve(match, { ...context, product }),
        ),
    );
    const definition = product.definition;
    if (definition.type === "OPERATOR") {
        for (const resolve of definition.contributions?.purchasePrice ?? []) {
            changes.push(resolve(match, { player, product }));
        }
    }

    return changes.filter((change) => change !== null);
}

export function purchaseUpgrade(match: MatchState, { player, product }: PurchaseContext) {
    return collect(match, player, ({ contributions }, context) =>
        (contributions?.purchaseUpgrade ?? []).map((resolve) =>
            resolve(match, { ...context, product }),
        ),
    ).find((id) => id !== null);
}

export function specialRefresh(match: MatchState, player: Ref<PlayerState>) {
    return collect(match, player, ({ contributions }, context) =>
        (contributions?.specialRefresh ?? []).map((resolve) => resolve(match, context)),
    ).includes(true);
}

export function operatorFilters(match: MatchState, player: Ref<PlayerState>) {
    return collect(match, player, ({ contributions }, context) =>
        (contributions?.operatorEligible ?? []).map(
            (resolve) => (definition: ChessDefinition) =>
                resolve(match, { ...context, definition }),
        ),
    );
}

export function dispatch<C extends Context, T>(
    match: MatchState,
    context: C,
    value: T,
    select: <H extends Context>(hooks: Hooks<H>) => readonly Hook<H & C, T>[] | undefined,
): Result<T> {
    const candidates = collect(match, context.player, ({ hooks }, _, resolve) => {
        const entries = hooks && select(hooks);

        return (entries ?? []).map((hook) => ({
            priority: hook.priority,
            invoke(state: MatchState, current: T) {
                const source = resolve(state);
                if (!source) {
                    return;
                }

                return invokeHook(state, hook, { ...source, ...context }, current);
            },
        }));
    });

    for (const candidate of ordered(candidates)) {
        const result = candidate.invoke(match, value);
        if (result) {
            match = result.state;
            value = result.value;
        }
    }

    return { state: match, value };
}

export function notify<C extends Context>(
    match: MatchState,
    context: C,
    select: <H extends Context>(hooks: Hooks<H>) => readonly Hook<H & C>[] | undefined,
): MatchState {
    return dispatch(match, context, undefined, select).state;
}
