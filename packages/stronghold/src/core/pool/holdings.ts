import type { Chess, ChessDefinition, ChessDefinitionId } from "../chess/chess.js";
import type { Equipment, EquipmentDefinition } from "../equipment/equipment.js";
import { requirePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { available, occupy, release, type Candidate, type State } from "./pool.js";

export function availableOperators(
    match: MatchState,
    player: PlayerIndex,
): readonly Candidate<ChessDefinition>[] {
    const self = requirePlayer(match, player);

    return [...available(match.operatorPool), ...available(self.personalPool)];
}

export function availableEquipment(match: MatchState): readonly Candidate<EquipmentDefinition>[] {
    return available(match.equipmentPool);
}

function changeOperatorPool(
    match: MatchState,
    player: PlayerIndex,
    definition: ChessDefinition,
    change: (
        pool: State<ChessDefinition>,
        id: ChessDefinitionId,
        count: number,
    ) => State<ChessDefinition>,
): MatchState {
    const { normalId, isGolden } = definition;
    const count = isGolden ? 3 : 1;
    if (requirePlayer(match, player).personalPool.definition.entries.has(normalId)) {
        return updatePlayer(match, player, (self) => ({
            ...self,
            personalPool: change(self.personalPool, normalId, count),
        }));
    }

    return { ...match, operatorPool: change(match.operatorPool, normalId, count) };
}

export function occupyOperator(match: MatchState, player: PlayerIndex, chess: Chess): MatchState {
    return changeOperatorPool(match, player, chess.definition, occupy);
}

export function releaseOperator(match: MatchState, player: PlayerIndex, chess: Chess): MatchState {
    return changeOperatorPool(match, player, chess.definition, release);
}

export function occupyEquipment(match: MatchState, item: Equipment): MatchState {
    return item.poolExempt
        ? match
        : { ...match, equipmentPool: occupy(match.equipmentPool, item.definition.id, 1) };
}

export function releaseEquipment(match: MatchState, item: Equipment): MatchState {
    return item.poolExempt
        ? match
        : { ...match, equipmentPool: release(match.equipmentPool, item.definition.id, 1) };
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
