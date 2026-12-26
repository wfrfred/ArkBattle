import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Formation, Placement } from "./formation.js";
import type { DeckCardSummary } from "./selectors.js";

export type Bench = readonly (DeckCardSummary | null)[];

export interface BenchReturn {
    readonly placement: Placement;
    readonly index: number;
}

export function benchKey(card: DeckCardSummary, index: number): string {
    return `bench:${card.unitDefId}:${index}`;
}

export function arrangeBench(
    battle: BattleState,
    deck: readonly DeckCardSummary[],
    placements: Formation,
    capacity: number,
    previous: Bench,
    returning?: BenchReturn,
): Bench {
    const deployed = new Set(placements.map((entry) => entry.cardRef));
    // The selector already accounts for deployed copies in a summon stack.
    const available = deck.filter(
        (card) => !deployed.has(card.ref) || card.ref.get(battle)?.owner?.type === "CARD",
    );
    const slots = Array<DeckCardSummary | null>(capacity).fill(null);
    for (const [index, card] of previous.entries()) {
        if (!card || index >= capacity) {
            continue;
        }
        // KEEP rebuilds every reference, even for unchanged squad members.
        const bound = card.ref.get(battle);
        const match = available.findIndex((next) =>
            bound ? next.ref === card.ref : next.unitDefId === card.unitDefId,
        );
        if (match >= 0) {
            slots[index] = available.splice(match, 1)[0]!;
        }
    }
    if (returning) {
        const match = available.findIndex((card) => card.ref === returning.placement.cardRef);
        if (match >= 0) {
            const next = slots.indexOf(null, returning.index);
            const index = next >= 0 ? next : slots.indexOf(null);
            if (index >= 0) {
                slots[index] = available.splice(match, 1)[0]!;
            }
        }
    }
    for (const card of available) {
        const index = slots.indexOf(null);
        slots[index >= 0 ? index : slots.length] = card;
    }
    return slots;
}
