import { replaceIn } from "arkbattle/core/common/object.js";
import { create, type Query } from "arkbattle/core/common/query.js";
import type { Chess } from "../chess/chess.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import {
    sameUnit,
    type FormationUnit,
    type Placement,
    type State,
    type SummonDefinition,
} from "./board.js";
import { acceptsPlacement } from "./placement.js";
import { removeFromField } from "./operations.js";

export interface SummonGroup {
    readonly owner: Ref<Chess>;
    readonly definition: SummonDefinition;
    readonly remaining: number;
    readonly bench: number | null;
}

interface Group {
    readonly unit: Extract<FormationUnit, { type: "SUMMON" }>;
    readonly owner: Placement;
    remaining: number;
    bench: number | null;
}

function groupsFor(board: State, accepts?: (group: Group, placement: Placement) => boolean) {
    const groups: Group[] = [];

    for (const owner of board.placements) {
        const { unit } = owner;
        if (unit.type !== "OPERATOR") {
            continue;
        }

        const chess = board.chess.get(unit.chess)!;

        for (const definition of chess.definition.forms[chess.form].summons) {
            if (
                !chess.operator.associatedCards.some(
                    (card) => card.unitDefinition.id === definition.id,
                )
            ) {
                continue;
            }

            groups.push({
                unit: { type: "SUMMON", owner: unit.chess, definition },
                owner,
                remaining: definition.limit,
                bench: null,
            });
        }
    }

    const recalled: Placement[] = [];

    for (const placement of board.placements) {
        if (placement.unit.type !== "SUMMON") {
            continue;
        }

        const group = groups.find((item) => sameUnit(item.unit, placement.unit));
        if (!group || group.remaining === 0 || (accepts && !accepts(group, placement))) {
            recalled.push(placement);
        } else {
            group.remaining--;
        }
    }
    for (const [index, unit] of board.bench.entries()) {
        if (unit?.type !== "SUMMON") {
            continue;
        }

        const group = groups.find((item) => sameUnit(item.unit, unit));
        if (group && group.remaining > 0 && group.bench === null) {
            group.bench = index;
        }
    }

    return { groups, recalled };
}

export function summons(board: State): Query<SummonGroup> {
    return create(function* () {
        for (const { unit, remaining, bench } of groupsFor(board).groups) {
            yield { owner: unit.owner, definition: unit.definition, remaining, bench };
        }
    });
}

export function resolveSummons(board: State): State {
    const { groups, recalled } = groupsFor(board, ({ owner }, placement) =>
        acceptsPlacement(board, placement, owner),
    );
    const bench = board.bench.map((unit, index) =>
        unit?.type !== "SUMMON" || groups.some((group) => group.bench === index) ? unit : null,
    );

    for (const group of groups) {
        if (group.remaining > 0 && group.bench === null) {
            const slot = bench.lastIndexOf(null);
            if (slot < 0) {
                break;
            }

            bench[slot] = group.unit;
        }
    }

    board = removeFromField(board, recalled);

    if (bench.some((unit, index) => unit !== board.bench[index])) {
        board = replaceIn(board, ["bench"], bench);
    }

    return board;
}

export function reconcileSummons(match: MatchState, player: Ref<PlayerState>): MatchState {
    const board = resolveSummons(player.get(match)!.board);

    return replaceIn(match, ["players", player.index, "board"], board);
}
