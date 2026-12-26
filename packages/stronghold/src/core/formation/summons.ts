import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { containsTile } from "arkbattle/core/geometry/range.js";
import type { ChessId } from "../chess/chess.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import { acceptsPlacement, type SummonDefinition } from "./board.js";
import {
    sameEntry,
    type FormationEntry,
    type FormationState,
    type Placement,
} from "./formation.js";

type SummonEntry = Extract<FormationEntry, { type: "SUMMON" }>;

interface Group {
    readonly entry: SummonEntry;
    readonly owner: Placement;
    readonly definition: SummonDefinition;
    remaining: number;
    bench: number | null;
}

export interface SummonGroup {
    readonly owner: ChessId;
    readonly summonId: string;
    readonly remaining: number;
    readonly bench: number | null;
}

function groupsFor(player: PlayerState, placements: readonly Placement[]): Group[] {
    const groups: Group[] = [];
    for (const owner of placements) {
        if (owner.entry.type !== "OPERATOR") {
            continue;
        }
        const chess = player.inventory.chess.get(owner.entry.chess);
        const ids = new Set<string>();
        for (const definition of chess?.definition.summons ?? []) {
            assertNonnegativeSafeInteger(definition.limit, "summon limit");
            if (ids.has(definition.id)) {
                throw new RangeError(`duplicate summon type ${definition.id}`);
            }
            ids.add(definition.id);
            groups.push({
                entry: { type: "SUMMON", owner: owner.entry.chess, summonId: definition.id },
                owner,
                definition,
                remaining: definition.limit,
                bench: null,
            });
        }
    }
    return groups;
}

export function listSummons(match: MatchState, player: PlayerIndex): readonly SummonGroup[] {
    const state = match.players[player];
    if (!state) {
        return [];
    }
    const { bench, placements } = state.formation;
    return groupsFor(state, placements).map(({ entry, remaining }) => {
        const slot = bench.findIndex((item) => item !== null && sameEntry(item, entry));
        return {
            owner: entry.owner,
            summonId: entry.summonId,
            remaining: remaining - placements.filter((item) => sameEntry(item.entry, entry)).length,
            bench: slot < 0 ? null : slot,
        };
    });
}

export interface MovePreview {
    readonly formation: FormationState;
    readonly recalled: readonly Placement[];
}

export function resolveSummons(
    match: MatchState,
    player: PlayerIndex,
    formation: FormationState,
): MovePreview {
    const groups = groupsFor(match.players[player]!, formation.placements);
    const recalled: Placement[] = [];
    const placements = formation.placements.filter((placement) => {
        const { entry, tile } = placement;
        if (entry.type === "OPERATOR") {
            return true;
        }
        const group = groups.find((item) => sameEntry(item.entry, entry));
        if (group && group.remaining > 0) {
            const {
                owner,
                definition: { range },
            } = group;
            if (
                (!range || containsTile(owner.tile, range, owner.direction)(tile)) &&
                acceptsPlacement(match, player, placement, owner)
            ) {
                group.remaining--;
                return true;
            }
        }
        recalled.push(placement);
        return false;
    });

    const bench = formation.bench.map((entry, index) => {
        if (entry?.type !== "SUMMON") {
            return entry;
        }
        const group = groups.find((item) => sameEntry(item.entry, entry));
        if (!group || group.remaining === 0 || group.bench !== null) {
            return null;
        }
        group.bench = index;
        return entry;
    });
    for (const group of groups) {
        if (group.remaining > 0 && group.bench === null) {
            const slot = bench.lastIndexOf(null);
            if (slot < 0) {
                break;
            }
            bench[slot] = group.entry;
        }
    }
    const changed =
        recalled.length > 0 || bench.some((entry, index) => entry !== formation.bench[index]);
    return { formation: changed ? { ...formation, placements, bench } : formation, recalled };
}

export function reconcileFormation(match: MatchState, player: PlayerIndex): MatchState {
    return updatePlayer(match, player, (state) => {
        const { formation } = resolveSummons(match, player, state.formation);
        return formation === state.formation ? state : { ...state, formation };
    });
}
