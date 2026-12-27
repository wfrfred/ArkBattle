import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import type { ChessDefinition } from "../chess/chess.js";
import type { EquipmentDefinition } from "../equipment/equipment.js";
import { requirePlayer, type MatchState, type Result } from "../match.js";
import type { PlayerIndex } from "../player.js";
import * as rng from "../random.js";
import { remaining, type State } from "./state.js";

export { remaining, type State, type Definition } from "./state.js";

export interface Entry<D> {
    readonly definition: D;
    readonly remaining: number;
}

export type View<D> = Query<Entry<D>>;

export function view<D>(pool: State<D>): View<D> {
    return create(function* () {
        for (const definition of pool.definition.keys()) {
            const count = remaining(pool, definition);
            if (count > 0) {
                yield { definition, remaining: count };
            }
        }
    });
}

export function operators(match: MatchState, player: PlayerIndex): View<ChessDefinition> {
    const { personalPool } = requirePlayer(match, player);

    return view(match.operatorPool).concat(() => view(personalPool));
}

export function equipment(match: MatchState): View<EquipmentDefinition> {
    return view(match.equipmentPool);
}

export function draw<D>(
    match: MatchState,
    player: PlayerIndex,
    candidates: View<D>,
    count: number,
): Result<readonly D[]> {
    assertNonnegativeSafeInteger(count, "draw count");

    if (count === 0) {
        return { state: match, value: [] };
    }

    const entries = new Map<D, Entry<D>>();
    let total = 0;

    for (const entry of candidates) {
        if (!entries.has(entry.definition)) {
            entries.set(entry.definition, entry);
            total += entry.remaining;
        }
    }

    assertNonnegativeSafeInteger(total, "total remaining copies");

    const selected: D[] = [];

    while (selected.length < count && total > 0) {
        const roll = rng.next(match, player);
        match = roll.state;
        let offset = Math.floor(roll.value * total);

        for (const { definition, remaining } of entries.values()) {
            if (offset < remaining) {
                selected.push(definition);
                entries.set(definition, { definition, remaining: remaining - 1 });
                total--;
                break;
            }

            offset -= remaining;
        }
    }

    return { state: match, value: selected };
}
