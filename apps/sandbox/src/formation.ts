import type { Deployment } from "arkbattle/core/battle/deployment/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import type { State as BattleState } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import { Direction, DIRECTIONS } from "arkbattle/core/geometry/direction.js";
import type { blocker } from "arkbattle/core/unit/capability/blocking/index.js";
import type { FacingDirection, TileCoord } from "arkbattle-web";

export interface Placement {
    readonly id: string;
    readonly cardRef: Ref<cards.Card>;
    readonly tile: TileCoord;
    readonly direction: FacingDirection | null;
}

export type Formation = readonly Placement[];

interface PlacementOption {
    readonly tile: TileCoord;
    readonly directions: readonly (FacingDirection | null)[];
}

export function findCard(state: BattleState, deployment: Ref<Deployment>, id: string) {
    return cards.all(state, deployment).find((card) => card.unitDefinition.id === id);
}

function requestFor(card: cards.Card, tilePosition: TileCoord, direction: FacingDirection | null) {
    return {
        card: cards.ref(card),
        tilePosition,
        direction,
        quote: {
            dp: null,
            stock: card.definition.supply.consumption,
            slots: card.definition.slot,
        },
    };
}

function applyFormation(
    initial: BattleState,
    deployment: Ref<Deployment>,
    formation: Formation,
    strict: boolean,
) {
    let state = initial;
    const retained: Placement[] = [];
    const ordered = [...formation].sort(({ tile: a }, { tile: b }) => a[0] - b[0] || b[1] - a[1]);
    for (const placement of ordered) {
        const { id, tile, direction } = placement;
        const card = placement.cardRef.get(state);
        const next =
            card?.deployment === deployment
                ? cards.deploy(state, requestFor(card, tile, direction))
                : state;
        if (next === state) {
            if (strict) {
                throw new Error(`无法在格子（${tile.join(", ")}）部署干员 ${id}`);
            }
            continue;
        }
        state = next;
        retained.push(placement);
    }
    return { state, retained };
}

export function deployFormation(
    initial: BattleState,
    deployment: Ref<Deployment>,
    formation: Formation,
): BattleState {
    return applyFormation(initial, deployment, formation, true).state;
}

export function retainFormation(
    initial: BattleState,
    deployment: Ref<Deployment>,
    formation: Formation,
): Formation {
    return applyFormation(initial, deployment, formation, false).retained;
}

const choices = [null, ...DIRECTIONS];

function optionsFor(
    state: BattleState,
    card: cards.Card,
    columns = state.battlefield.map.columns,
): PlacementOption[] {
    const options: PlacementOption[] = [];
    const { rows } = state.battlefield.map;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
            const tile: TileCoord = [col, row];
            const directions = choices.filter((direction) =>
                cards.canDeploy(state, requestFor(card, tile, direction)),
            );
            if (directions.length) {
                options.push({ tile, directions });
            }
        }
    }
    return options;
}

export function placementOptions(
    initial: BattleState,
    deployment: Ref<Deployment>,
    formation: Formation,
    cardRef: Ref<cards.Card>,
): readonly PlacementOption[] {
    const others = formation.filter((placement) => placement.cardRef !== cardRef);
    const state = deployFormation(initial, deployment, others);
    const card = cardRef.get(state);
    return card?.deployment === deployment ? optionsFor(state, card) : [];
}

function faceTarget({ tile, directions }: PlacementOption, target: TileCoord) {
    const dx = target[0] - tile[0];
    const dy = target[1] - tile[1];
    function alignment(direction: FacingDirection | null) {
        if (!direction) {
            return 0;
        }
        const [x, y] = Direction.vector(direction);
        return x * dx + y * dy;
    }
    return directions.reduce((a, b) => (alignment(a) >= alignment(b) ? a : b));
}

interface Lane {
    readonly route: readonly TileCoord[];
    guards: number;
}

function nearestOption(options: PlacementOption[], lanes: Lane[]) {
    let best = options[0]!;
    let target = best.tile;
    let lane: Lane | undefined;
    let distance = Infinity;
    for (const candidate of lanes) {
        for (const [index, point] of candidate.route.entries()) {
            for (const option of options) {
                const dx = option.tile[0] - point[0];
                const dy = option.tile[1] - point[1];
                const squared = dx * dx + dy * dy;
                if (squared < distance) {
                    best = option;
                    lane = candidate;
                    distance = squared;
                    target = candidate.route[index - 1] ?? point;
                }
            }
        }
    }
    return { best, target, lane, distance };
}

export function autoFormation(
    initial: BattleState,
    deployment: Ref<Deployment>,
    squad: readonly string[],
    routes: readonly (readonly TileCoord[])[],
    columns = initial.battlefield.map.columns,
): Formation {
    const lanes = routes.filter((route) => route.length).map((route) => ({ route, guards: 0 }));
    const formation: Placement[] = [];
    let state = initial;
    for (const id of squad) {
        const card = findCard(state, deployment, id);
        if (!card) {
            continue;
        }
        const options = optionsFor(state, card, columns);
        if (!options.length) {
            continue;
        }
        const definition: cards.UnitDefinition & { blocker?: blocker.Definition } =
            card.unitDefinition;
        const blocks = (definition.blocker?.capacity ?? 0) > 0;
        const priority = [...lanes].sort((a, b) =>
            blocks ? a.guards - b.guards : b.guards - a.guards,
        );
        const { best, lane, distance, target } = nearestOption(options, priority);
        const direction = faceTarget(best, target);
        state = cards.deploy(state, requestFor(card, best.tile, direction));
        formation.push({ id, cardRef: cards.ref(card), tile: best.tile, direction });
        if (blocks && lane && distance === 0) {
            lane.guards++;
        }
    }
    // Squad order decides who gets a place. Opening effects run in board order.
    return retainFormation(initial, deployment, formation);
}
