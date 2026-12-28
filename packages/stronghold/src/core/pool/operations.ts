import type { Ref } from "../common/ref.js";
import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import * as rng from "arkbattle/core/common/rng.js";
import type { Chess, ChessDefinition } from "../chess/chess.js";
import type { Equipment, EquipmentDefinition } from "../equipment/equipment.js";
import type { MatchState, Result } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Definition, State } from "./pool.js";
import type { Entry, View } from "./query.js";

export function draw<D>(
    match: MatchState,
    player: Ref<PlayerState>,
    candidates: View<D>,
    count: number,
): Result<readonly D[]> {
    assertNonnegativeSafeInteger(count, "draw count");

    if (count === 0) {
        return { state: match, value: [] };
    }

    const entries: Entry<D>[] = [];
    let total = 0;

    for (const entry of candidates) {
        entries.push(entry);
        total += entry.remaining;
    }

    assertNonnegativeSafeInteger(total, "total remaining copies");

    const selected: D[] = [];
    let seed = player.get(match)!.rngState;

    while (selected.length < count && total > 0) {
        const roll = rng.int(seed, total);
        seed = roll.state;
        let offset = roll.value;

        for (let i = 0; i < entries.length; i++) {
            const { definition, remaining } = entries[i]!;
            if (offset < remaining) {
                selected.push(definition);
                entries[i] = { definition, remaining: remaining - 1 };
                total--;
                break;
            }

            offset -= remaining;
        }
    }

    return {
        state: replaceIn(match, ["players", player.index, "rngState"], seed),
        value: selected,
    };
}

interface Change<D> {
    readonly definition: D;
    readonly count: number;
}

function occupy<D>(pool: State<D>, changes: Iterable<Change<D>>): State<D> {
    let occupied: Map<D, number> | undefined;

    for (const { definition, count } of changes) {
        assertPositiveSafeInteger(count, "copies to occupy");

        if (!pool.definition.has(definition)) {
            throw new RangeError("unknown pool definition");
        }

        // 已上架的最后一份可以在多个席位成交，超额部分也必须等量归还。
        occupied ??= new Map(pool.occupied);
        const total = (occupied.get(definition) ?? 0) + count;
        assertPositiveSafeInteger(total, "occupied copies");
        occupied.set(definition, total);
    }

    if (!occupied) {
        return pool;
    }

    return { ...pool, occupied };
}

function release<D>(pool: State<D>, changes: Iterable<Change<D>>): State<D> {
    let occupied: Map<D, number> | undefined;

    for (const { definition, count } of changes) {
        assertPositiveSafeInteger(count, "copies to release");
        occupied ??= new Map(pool.occupied);
        const total = (occupied.get(definition) ?? 0) - count;
        assertNonnegativeSafeInteger(total, "occupied copies");

        if (total === 0) {
            occupied.delete(definition);
        } else {
            occupied.set(definition, total);
        }
    }

    if (!occupied) {
        return pool;
    }

    return { ...pool, occupied };
}

function partitionOperators(chess: Iterable<Chess>, personalPool: Definition<ChessDefinition>) {
    const shared: Change<ChessDefinition>[] = [];
    const personal: Change<ChessDefinition>[] = [];

    for (const { definition, form } of chess) {
        const changes = personalPool.has(definition) ? personal : shared;
        changes.push({ definition, count: form === definition.golden ? 3 : 1 });
    }

    return { shared, personal };
}

function* equipmentChanges(items: Iterable<Equipment>): Iterable<Change<EquipmentDefinition>> {
    for (const item of items) {
        if (!item.poolExempt) {
            yield { definition: item.definition, count: 1 };
        }
    }
}

export function occupyOperators(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: Iterable<Chess>,
): MatchState {
    const { personalPool } = player.get(match)!;
    const { shared, personal } = partitionOperators(chess, personalPool.definition);
    match = replaceIn(match, ["operatorPool"], occupy(match.operatorPool, shared));

    return replaceIn(
        match,
        ["players", player.index, "personalPool"],
        occupy(personalPool, personal),
    );
}

export function releaseOperators(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: Iterable<Chess>,
): MatchState {
    const { personalPool } = player.get(match)!;
    const { shared, personal } = partitionOperators(chess, personalPool.definition);
    match = replaceIn(match, ["operatorPool"], release(match.operatorPool, shared));

    return replaceIn(
        match,
        ["players", player.index, "personalPool"],
        release(personalPool, personal),
    );
}

export function occupyEquipment(match: MatchState, items: Iterable<Equipment>): MatchState {
    return replaceIn(
        match,
        ["equipmentPool"],
        occupy(match.equipmentPool, equipmentChanges(items)),
    );
}

export function releaseEquipment(match: MatchState, items: Iterable<Equipment>): MatchState {
    return replaceIn(
        match,
        ["equipmentPool"],
        release(match.equipmentPool, equipmentChanges(items)),
    );
}
