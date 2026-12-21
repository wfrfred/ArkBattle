import type { State as BattleState } from "../../../../core/battle/index.js";
import { shuffle } from "../../../../core/battle/rng.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { distance, effectiveMap } from "../../../../core/battlefield/navigation/query.js";
import { Vec2 } from "../../../../core/common/vector.js";
import {
    Tile,
    World,
    type TilePosition,
    type WorldPosition,
} from "../../../../core/geometry/coordinate.js";
import { DIRECTIONS, Direction } from "../../../../core/geometry/direction.js";
import type { Plan } from "../../../../core/unit/capability/route/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { spawn as summon } from "../../common/summon.js";
import { enemyId } from "./parameters.js";

function nearest(battle: BattleState, position: WorldPosition, from: TilePosition | null) {
    const { navigation } = battle.battlefield;
    const map = effectiveMap(navigation, "WALK");
    const reachable = (tile: TilePosition) =>
        map.get(tile)?.passable &&
        (from === null || distance(navigation, "WALK", from, tile) !== null);
    const root = World.toTile(position);
    if (reachable(root)) {
        return root;
    }

    let best: TilePosition | null = null;
    let minimum = Infinity;

    for (let row = 0; row < map.rows; row++) {
        for (let col = 0; col < map.columns; col++) {
            const tile: TilePosition = [col, row];
            const squared = Vec2.distanceSquared(Tile.center(tile), position);
            if (squared < minimum && reachable(tile)) {
                best = tile;
                minimum = squared;
            }
        }
    }

    return best;
}

function enter(battle: BattleState, owner: Unit, tile: TilePosition, target: WorldPosition) {
    const branch = tile[0] < World.toTile(owner.position)[0] ? "left_acfncb" : "right_acfncb";
    const entry = battle.schedule.definition.branches[branch]?.phases[0]?.entries[0];
    if (!entry || !("definition" in entry) || entry.definition.id !== enemyId) {
        return battle;
    }

    const point = nearest(battle, target, tile);
    if (!point) {
        return battle;
    }

    const plan: Plan = {
        ...entry.plan,
        startPosition: tile,
        checkpoints: [
            {
                type: "MOVE",
                position: point,
                offset: Vec2.equal(point, World.toTile(target))
                    ? Vec2.sub(target, Tile.center(point))
                    : [0, 0],
                randomizeOffset: false,
            },
            ...entry.plan.checkpoints.map((checkpoint) =>
                checkpoint.type === "GOTO"
                    ? { ...checkpoint, index: checkpoint.index + 1 }
                    : checkpoint,
            ),
        ],
    };

    return summon(
        battle,
        { position: Tile.center(tile), plan, index: 0, offset: [0, 0] },
        {
            definition: entry.definition,
            mode: entry.mode,
            wait: "NONE",
            lifePointLoss: entry.lifePointLoss,
        },
        0,
    ).state;
}

export function spawn(battle: BattleState, owner: Unit, position: WorldPosition): BattleState {
    const tile = nearest(battle, position, null);

    return tile === null ? battle : enter(battle, owner, tile, position);
}

export function flood(battle: BattleState, owner: Unit, position: WorldPosition): BattleState {
    const root = World.toTile(position);
    const walk = effectiveMap(battle.battlefield.navigation, "WALK");
    const tiles = DIRECTIONS.map((direction) => Vec2.add(root, Direction.vector(direction))).filter(
        (tile) => {
            const state = get(battle.battlefield.map, tile)?.state;

            return (
                walk.get(tile)?.passable &&
                state?.elevation === "LOWLAND" &&
                (state.placement === "MELEE" || state.placement === "ALL")
            );
        },
    );
    const order = shuffle(battle, tiles);
    battle = order.state;

    for (const tile of order.value) {
        battle = enter(battle, owner, tile, position);
    }

    return battle;
}
