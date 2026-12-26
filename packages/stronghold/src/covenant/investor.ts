import type { ChessDefinitionId } from "../chess/chess.js";
import type { MatchDefinition } from "../match.js";
import type { PlayerState } from "../player.js";

export function gainTriggerCount(definition: MatchDefinition, player: PlayerState): number {
    if (!definition.covenants.has("INVESTOR")) {
        return 1;
    }

    const { placements, bench } = player.formation;
    const investors = new Set<ChessDefinitionId>();
    for (const entry of [...placements.map((placement) => placement.entry), ...bench]) {
        if (entry?.type !== "OPERATOR") {
            continue;
        }

        const chess = player.inventory.chess.get(entry.chess);
        if (chess?.definition.covenants.includes("INVESTOR")) {
            investors.add(chess.definition.normalId);
        }
    }

    if (investors.size < 3) {
        return 1;
    }

    const layers = player.covenants.get("INVESTOR");
    return layers && layers.permanent + layers.temporary >= 100 ? 3 : 2;
}
