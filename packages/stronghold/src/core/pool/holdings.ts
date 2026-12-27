import { replaceIn } from "arkbattle/core/common/object.js";
import type { Chess, ChessDefinition } from "../chess/chess.js";
import type { Equipment, EquipmentDefinition } from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { occupy, release, type BatchEntry, type Definition } from "./state.js";

function partitionOperators(chess: Iterable<Chess>, personalPool: Definition<ChessDefinition>) {
    const shared: BatchEntry<ChessDefinition>[] = [];
    const personal: BatchEntry<ChessDefinition>[] = [];

    for (const { definition, form } of chess) {
        const entries = personalPool.has(definition) ? personal : shared;
        entries.push({ definition, count: form === definition.golden ? 3 : 1 });
    }

    return { shared, personal };
}

function* equipmentEntries(items: Iterable<Equipment>): Iterable<BatchEntry<EquipmentDefinition>> {
    for (const item of items) {
        if (!item.poolExempt) {
            yield { definition: item.definition, count: 1 };
        }
    }
}

export function occupyOperators(
    match: MatchState,
    player: PlayerIndex,
    chess: Iterable<Chess>,
): MatchState {
    const { personalPool } = match.players[player]!;
    const { shared, personal } = partitionOperators(chess, personalPool.definition);
    match = replaceIn(match, ["operatorPool"], occupy(match.operatorPool, shared));

    return replaceIn(match, ["players", player, "personalPool"], occupy(personalPool, personal));
}

export function releaseOperators(
    match: MatchState,
    player: PlayerIndex,
    chess: Iterable<Chess>,
): MatchState {
    const { personalPool } = match.players[player]!;
    const { shared, personal } = partitionOperators(chess, personalPool.definition);
    match = replaceIn(match, ["operatorPool"], release(match.operatorPool, shared));

    return replaceIn(match, ["players", player, "personalPool"], release(personalPool, personal));
}

export function occupyEquipment(match: MatchState, items: Iterable<Equipment>): MatchState {
    return replaceIn(
        match,
        ["equipmentPool"],
        occupy(match.equipmentPool, equipmentEntries(items)),
    );
}

export function releaseEquipment(match: MatchState, items: Iterable<Equipment>): MatchState {
    return replaceIn(
        match,
        ["equipmentPool"],
        release(match.equipmentPool, equipmentEntries(items)),
    );
}
