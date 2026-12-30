import assert from "node:assert/strict";
import { test } from "node:test";
import { create as createPlatform } from "arkbattle/content/devices/shooting-platform.js";
import * as Battle from "arkbattle/core/battle/index.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import { at as occupancyAt } from "arkbattle/core/battlefield/occupancy.js";
import { Tile } from "arkbattle/core/geometry/coordinate.js";
import { Hooks } from "arkbattle/core/hook.js";
import { acquireChess, board } from "arkbattle-stronghold/core";
import { makeMatch, normal, operator, pool, tile } from "./helpers.js";

test("a preset shooting platform supports repeated ranged deployment during preparation", () => {
    const position = [0, 0];
    const map = createMap(1, 1, Tiles.empty().add(tile("NONE", "LOWLAND")), [], []);
    const {
        battlefield,
        execution: { nextUnitId },
    } = Battle.initialize({
        map,
        initialUnits: [
            Battle.initialUnit({
                definition: createPlatform({
                    maxHp: 100,
                    recoverySpeed: 0,
                    taunt: -1,
                    groupTags: [],
                }),
                position: Tile.center(position),
                initial: { occupancy: { tile: position, direction: null } },
                hooks: Hooks.empty(),
            }),
        ],
        initialEffects: [],
        lifePoints: { balance: 0, temporary: 0 },
        schedule: { waves: [], branches: {} },
        moveMultiplier: 1,
        pushMultiplier: 0.5,
        rngState: 7,
        deployments: [
            {
                id: "player",
                costCeiling: 99,
                dp: { initial: 0, min: 0, max: 99, recoveryInterval: null },
                slot: { limit: null },
                initialCards: [],
                initialEffects: [],
                initialUnits: [],
            },
        ],
    });
    const { support } = occupancyAt(battlefield, position);
    assert.ok(support);

    const ranged = operator("r", { placement: { position: "RANGED" } });
    const device = operator("device", { placement: { slot: "SUPPORT" } });
    const match = makeMatch({
        definition: { board: { battlefield, nextUnitId }, operatorPool: pool([ranged, device]) },
    });
    const player = match.players[0].ref;
    const terrain = board.getTile(match, player, position);
    assert.equal(terrain.elevation, "HIGHLAND");
    assert.equal(terrain.placement, "RANGED");
    const ready = acquireChess(match, player, normal(ranged));
    const bench = { type: "BENCH", index: player.get(ready).board.bench.length - 1 };
    const deploy = { from: bench, to: { type: "FIELD", tile: position, direction: "RIGHT" } };
    const deployed = board.move(ready, player, deploy);
    const state = player.get(deployed).board;
    assert.equal(board.placementAt(state, position, "SUPPORT"), undefined);
    const placement = board.placementAt(state, position, "OCCUPANT");
    assert.ok(placement);
    assert.equal(placement.ref.id, nextUnitId);
    assert.equal(board.getUnit(state, placement).occupancy.pair, null);

    const occupied = acquireChess(deployed, player, normal(device));
    assert.equal(board.move(occupied, player, deploy), occupied);

    const withdrawn = board.move(deployed, player, {
        from: { type: "FIELD", placement: placement.ref.id },
        to: bench,
    });
    const cleared = player.get(withdrawn).board;
    assert.equal(cleared.bench[bench.index], placement.unit);
    assert.deepEqual(occupancyAt(cleared.battlefield, position), { support, occupant: null });

    const redeployed = player.get(board.move(withdrawn, player, deploy)).board;
    assert.equal(board.placementAt(redeployed, position, "OCCUPANT")?.unit, placement.unit);
});
