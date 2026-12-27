import { replaceIn } from "arkbattle/core/common/object.js";
import type { Chess, ChessDefinition } from "../chess/chess.js";
import type { Equipment, EquipmentDefinition } from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { occupy, release } from "./state.js";

export function hasPoolEntry(
    match: MatchState,
    player: PlayerIndex,
    definition: ChessDefinition | EquipmentDefinition,
): boolean {
    if (definition.type === "EQUIPMENT") {
        return match.equipmentPool.definition.has(definition);
    }

    return (
        match.operatorPool.definition.has(definition) ||
        match.players[player]!.personalPool.definition.has(definition)
    );
}

function copies({ definition, form }: Chess): number {
    return form === definition.golden ? 3 : 1;
}

export function occupyOperator(match: MatchState, player: PlayerIndex, chess: Chess): MatchState {
    const self = match.players[player]!;
    if (self.personalPool.definition.has(chess.definition)) {
        const personalPool = occupy(self.personalPool, chess.definition, copies(chess));

        return replaceIn(match, ["players", player, "personalPool"], personalPool);
    }

    return { ...match, operatorPool: occupy(match.operatorPool, chess.definition, copies(chess)) };
}

export function releaseOperator(match: MatchState, player: PlayerIndex, chess: Chess): MatchState {
    const self = match.players[player]!;
    if (self.personalPool.definition.has(chess.definition)) {
        const personalPool = release(self.personalPool, chess.definition, copies(chess));

        return replaceIn(match, ["players", player, "personalPool"], personalPool);
    }

    return { ...match, operatorPool: release(match.operatorPool, chess.definition, copies(chess)) };
}

export function occupyEquipment(match: MatchState, item: Equipment): MatchState {
    return item.poolExempt
        ? match
        : { ...match, equipmentPool: occupy(match.equipmentPool, item.definition, 1) };
}

export function releaseEquipment(match: MatchState, item: Equipment): MatchState {
    return item.poolExempt
        ? match
        : { ...match, equipmentPool: release(match.equipmentPool, item.definition, 1) };
}

export function releaseHoldings(
    match: MatchState,
    player: PlayerIndex,
    chess: Iterable<Chess>,
    equipment: Iterable<Equipment | null>,
): MatchState {
    for (const item of chess) {
        match = releaseOperator(match, player, item);

        for (const worn of item.equipment) {
            if (worn) {
                match = releaseEquipment(match, worn);
            }
        }
    }
    for (const item of equipment) {
        if (item) {
            match = releaseEquipment(match, item);
        }
    }

    return match;
}
