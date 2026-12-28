import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { containsTile } from "arkbattle/core/geometry/range.js";
import type { ChessId } from "../chess/chess.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { acceptsPlacement, type SummonDefinition } from "./board.js";
import {
    sameEntry,
    type FormationEntry,
    type FormationState,
    type Placement,
} from "./formation.js";

export interface SummonGroup {
    readonly owner: ChessId;
    readonly summonId: string;
    readonly remaining: number;
    readonly bench: number | null;
}

interface SummonResolution {
    readonly formation: FormationState;
    readonly recalled: readonly Placement[];
}

interface Group {
    readonly entry: Extract<FormationEntry, { type: "SUMMON" }>;
    readonly owner: Pick<Placement, "tile" | "direction">;
    readonly definition: SummonDefinition;
    remaining: number;
    bench: number | null;
}

function groupsFor(
    player: PlayerState,
    formation: FormationState,
    accepts?: (group: Group, placement: Placement) => boolean,
) {
    const groups: Group[] = [];

    for (const { entry, tile, direction } of formation.placements) {
        if (entry.type !== "OPERATOR") {
            continue;
        }

        const chess = player.inventory.chess.get(entry.chess);
        if (!chess) {
            continue;
        }
        for (const definition of chess.form.summons) {
            groups.push({
                entry: { type: "SUMMON", owner: entry.chess, summonId: definition.id },
                owner: { tile, direction },
                definition,
                remaining: definition.limit,
                bench: null,
            });
        }
    }

    const recalled: Placement[] = [];

    for (const placement of formation.placements) {
        if (placement.entry.type !== "SUMMON") {
            continue;
        }

        const group = groups.find((item) => sameEntry(item.entry, placement.entry));
        if (!group || group.remaining === 0 || (accepts && !accepts(group, placement))) {
            recalled.push(placement);
        } else {
            group.remaining--;
        }
    }
    for (const [index, entry] of formation.bench.entries()) {
        if (entry?.type !== "SUMMON") {
            continue;
        }

        const group = groups.find((item) => sameEntry(item.entry, entry));
        if (group && group.remaining > 0 && group.bench === null) {
            group.bench = index;
        }
    }

    return { groups, recalled };
}

export function listSummons(match: MatchState, player: Ref<PlayerState>): readonly SummonGroup[] {
    const state = player.get(match);
    if (!state) {
        return [];
    }

    const { groups } = groupsFor(state, state.formation);

    return groups.map(({ entry, remaining, bench }) => ({
        owner: entry.owner,
        summonId: entry.summonId,
        remaining,
        bench,
    }));
}

export function resolveSummons(
    match: MatchState,
    player: Ref<PlayerState>,
    formation: FormationState,
): SummonResolution {
    const { groups, recalled } = groupsFor(
        player.get(match)!,
        formation,
        ({ owner, definition }, placement) => {
            const { range } = definition;

            return (
                (range === null ||
                    containsTile(owner.tile, range, owner.direction)(placement.tile)) &&
                acceptsPlacement(match, player, placement, definition.placement, owner)
            );
        },
    );
    const bench = formation.bench.map((entry, index) =>
        entry?.type !== "SUMMON" || groups.some((group) => group.bench === index) ? entry : null,
    );

    for (const group of groups) {
        if (group.remaining > 0 && group.bench === null) {
            const slot = bench.lastIndexOf(null);
            if (slot < 0) {
                break;
            }

            bench[slot] = group.entry;
        }
    }

    const placements =
        recalled.length === 0
            ? formation.placements
            : formation.placements.filter(({ id }) => !recalled.some((item) => item.id === id));
    const changed = bench.some((entry, index) => entry !== formation.bench[index]);
    if (!changed && placements === formation.placements) {
        return { formation, recalled };
    }

    return {
        formation: { ...formation, placements, bench: changed ? bench : formation.bench },
        recalled,
    };
}

export function reconcileFormation(match: MatchState, player: Ref<PlayerState>): MatchState {
    const self = player.get(match)!;
    const { formation } = resolveSummons(match, player, self.formation);

    return replaceIn(match, ["players", player.index, "formation"], formation);
}
