import type { Deployment } from "arkbattle/core/battle/deployment/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { Vec2 } from "arkbattle/core/common/vector.js";
import type { State as BattleState } from "arkbattle/core/battle/index.js";
import { replace } from "arkbattle/core/battle/deployment/deck/index.js";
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

export function placementKey({ id, tile }: Placement): string {
    return `plan:${id}:${tile[0]},${tile[1]}`;
}

interface PlacementOption {
    readonly tile: TileCoord;
    readonly directions: readonly (FacingDirection | null)[];
}

export function findCard(state: BattleState, deployment: Ref<Deployment>, id: string) {
    return cards.all(state, deployment).find((card) => card.unitDefinition.id === id);
}

export function availableSummons(state: BattleState, card: cards.Card): number {
    if (
        card.owner?.type !== "CARD" ||
        cards.resolveDeployment(card) !== cards.standardDeployment ||
        !cards.isInHand(state, card)
    ) {
        return 0;
    }
    const limit = cards.supply.resolveActiveLimit(card);
    return limit === null
        ? card.supply.stock
        : Math.min(card.supply.stock, Math.max(0, limit - card.units.length));
}

function preparePlacement(state: BattleState, card: cards.Card) {
    if (card.owner?.type !== "CARD") {
        return state;
    }
    if (!availableSummons(state, card)) {
        return null;
    }
    // Multiple opening placements share stock, but do not wait for one another's cooldown.
    return cards.supply.isReady(card) ? state : replace(state, cards.supply.setCooldown(card, 0));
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

function place(state: BattleState, card: cards.Card, { tile, direction }: Placement) {
    const prepared = preparePlacement(state, card);
    if (!prepared) {
        return state;
    }
    const next = cards.deploy(prepared, requestFor(card, tile, direction));
    return next === prepared ? state : next;
}

export function planFormation(
    initial: BattleState,
    deployment: Ref<Deployment>,
    formation: Formation,
    strict = false,
) {
    let state = initial;
    const placements: Placement[] = [];
    const phase = (entry: Placement) => Number(entry.cardRef.get(initial)?.owner?.type === "CARD");
    const ordered = [...formation].sort(
        (a, b) => phase(a) - phase(b) || a.tile[0] - b.tile[0] || b.tile[1] - a.tile[1],
    );
    for (const placement of ordered) {
        const { id, tile } = placement;
        const card = placement.cardRef.get(state);
        const next = card?.deployment === deployment ? place(state, card, placement) : state;
        if (next !== state) {
            placements.push(placement);
            state = next;
        } else if (strict) {
            throw new Error(`无法在格子（${tile.join(", ")}）部署 ${id}`);
        }
    }
    return { state, placements };
}

export function deployFormation(
    initial: BattleState,
    deployment: Ref<Deployment>,
    formation: Formation,
): BattleState {
    return planFormation(initial, deployment, formation, true).state;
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
    moving: Placement | null,
): readonly PlacementOption[] {
    const others = formation.filter((placement) => placement !== moving);
    const { state } = planFormation(initial, deployment, others);
    const card = cardRef.get(state);
    if (card?.deployment !== deployment) {
        return [];
    }
    const prepared = preparePlacement(state, card);
    if (!prepared) {
        return [];
    }
    const options = optionsFor(prepared, card);
    if (!moving || card.owner !== null) {
        return options;
    }

    // Removing the owner from the trial layout also suppresses its summons.
    const occupied = others.filter((entry) => {
        const other = entry.cardRef.get(initial);
        return (
            other?.owner?.reference === cardRef &&
            other.unitDefinition.occupancy.slot === card.unitDefinition.occupancy.slot
        );
    });
    return options.filter(({ tile }) => !occupied.some((entry) => Vec2.equal(entry.tile, tile)));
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
) {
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
    return planFormation(initial, deployment, formation);
}
