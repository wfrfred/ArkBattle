import type { Chess, ChessDefinition } from "../chess/chess.js";
import type { Equipment, EquipmentDefinition } from "../equipment/equipment.js";
import { requirePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { available, occupy, release, type Candidate, type State } from "./pool.js";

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
        requirePlayer(match, player).personalPool.definition.has(definition)
    );
}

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
    { definition, form }: Chess,
    change: (
        pool: State<ChessDefinition>,
        definition: ChessDefinition,
        count: number,
    ) => State<ChessDefinition>,
): MatchState {
    const count = form === definition.golden ? 3 : 1;
    if (requirePlayer(match, player).personalPool.definition.has(definition)) {
        return updatePlayer(match, player, (self) => ({
            ...self,
            personalPool: change(self.personalPool, definition, count),
        }));
    }

    return { ...match, operatorPool: change(match.operatorPool, definition, count) };
}

export function occupyOperator(match: MatchState, player: PlayerIndex, chess: Chess): MatchState {
    return changeOperatorPool(match, player, chess, occupy);
}

export function releaseOperator(match: MatchState, player: PlayerIndex, chess: Chess): MatchState {
    return changeOperatorPool(match, player, chess, release);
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
