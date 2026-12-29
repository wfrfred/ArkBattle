import type { Ref } from "../common/ref.js";
import { activeCovenants } from "../covenant/index.js";
import { activePlayerEffects, resolveActiveEffect } from "../effects.js";
import { accessibleEquipment, locateEquipment } from "../equipment/inventory.js";
import { currentGarrison, eligible, garrisonsOf, type GarrisonContext } from "../garrison.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Hooks } from "./hook.js";
import type { Context, Contributions } from "./shop.js";

interface Source<C extends Context> {
    readonly contributions?: Contributions<C>;
    readonly hooks?: Hooks<C>;
}

export function collect<T>(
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
