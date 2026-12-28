import type { Ref } from "../common/ref.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import type { ChessDefinition } from "../chess/chess.js";
import type { EquipmentDefinition } from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { State } from "./pool.js";

export interface Entry<D> {
    readonly definition: D;
    readonly remaining: number;
}

export type View<D> = Query<Entry<D>>;

export function remaining<D>(pool: State<D>, definition: D): number {
    const capacity = pool.definition.get(definition);
    if (capacity === undefined) {
        throw new RangeError("unknown pool definition");
    }

    return Math.max(0, capacity - (pool.occupied.get(definition) ?? 0));
}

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

export function operators(match: MatchState, player: Ref<PlayerState>): View<ChessDefinition> {
    const { personalPool } = player.get(match)!;

    return view(match.operatorPool).concat(() => view(personalPool));
}

export function equipment(match: MatchState): View<EquipmentDefinition> {
    return view(match.equipmentPool);
}
