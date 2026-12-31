import assert from "node:assert/strict";
import { test } from "node:test";
import { createOperatorResolver } from "arkbattle/content/operators/catalog.js";
import { loadTables } from "arkbattle/data/load.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import { create as createBattlefield } from "arkbattle/core/battlefield/state.js";
import { acquireChess, board } from "arkbattle-stronghold/core";
import { applyInput, canMove, lockFormation } from "arkbattle-stronghold";
import { configuration, makeMatch, operator, pool, normal, tile } from "./helpers.js";

const resolveOperator = createOperatorResolver(await loadTables());

function recruit(definitions, board = {}) {
    return definitions.reduce(
        (match, chess) => acquireChess(match, match.players[0].ref, normal(chess)),
        makeMatch({ definition: { board, operatorPool: pool(definitions), resolveOperator } }),
    );
}

function bench(index) {
    return { type: "BENCH", index };
}

function field(placement) {
    return { type: "FIELD", placement: placement.ref.id };
}

function destination(tile, direction) {
    return { type: "FIELD", tile, direction };
}

function place(match, from, tile, direction) {
    const next = board.move(match, match.players[0].ref, {
        from,
        to: destination(tile, direction),
    });
    assert.notEqual(next, match);
    return next;
}

test("bench order, deployment limit and facing survive field swaps and replacements", () => {
    const start = recruit(
        [operator("char_4047_pianst"), operator("char_4072_ironmn"), operator("char_206_gnosis")],
        {
            benchSize: 3,
            initialDeploymentLimit: 2,
        },
    );
    const { ref } = start.players[0];
    let match = board.move(start, ref, { from: bench(2), to: bench(0) });
    assert.equal(ref.get(match).board.bench[0], ref.get(start).board.bench[2]);
    match = place(match, bench(0), [0, 0], "DOWN");
    match = place(match, bench(1), [1, 0], "UP");
    const deploy = { from: bench(2), to: destination([2, 0], "RIGHT") };
    assert.equal(board.move(match, ref, deploy), match);
    const original = ref.get(match).board;
    const [a, b] = original.placements;
    const swap = { from: field(a), to: destination([1, 0], "DOWN") };
    assert.equal(canMove(match, ref, swap), true);
    const swapped = applyInput(match, ref, { type: "MOVE", move: swap });
    const after = ref.get(swapped).board;
    assert.equal(board.placementAt(after, [1, 0], "OCCUPANT").ref, a.ref);
    assert.equal(board.placementAt(after, [0, 0], "OCCUPANT").ref, b.ref);
    assert.equal(board.getUnit(after, b).occupancy.direction, "UP");

    const replacement = ref.get(match).board.bench[2];
    const exchanged = place(match, bench(2), [0, 0], "LEFT");
    const state = ref.get(exchanged).board;
    assert.equal(state.bench[2], a.unit);
    const placed = board.placementAt(state, [0, 0], "OCCUPANT");
    assert.equal(placed.unit, replacement);
    assert.equal(board.getUnit(state, placed).occupancy.direction, "LEFT");
});

test("static terrain and the player's area constrain both sides of a swap", () => {
    const high = tile("RANGED", "HIGHLAND");
    const low = tile("MELEE", "LOWLAND");
    const tiles = Tiles.empty().add(high).add(low).add(low).add(low);
    const area = {
        battlefield: createBattlefield(createMap(1, 4, tiles, [], [])),
        inArea: (player, [x]) => (player.index === 0 ? x < 3 : x === 3),
    };
    let match = recruit([operator("char_206_gnosis"), operator("char_4047_pianst")], area);
    match = place(match, bench(9), [0, 0], "RIGHT");
    match = place(match, bench(8), [1, 0], "RIGHT");
    const [ranged, melee] = match.players[0].board.placements;
    const from = field(ranged);
    const swap = { from, to: destination([1, 0], "RIGHT") };
    assert.equal(board.move(match, match.players[0].ref, swap), match);
    assert.equal(
        canMove(match, match.players[0].ref, { from, to: destination([3, 0], "RIGHT") }),
        false,
    );
    match = place(match, field(melee), [2, 0], "RIGHT");
    match = place(match, from, [1, 0], "RIGHT");
    const state = match.players[0].board;
    assert.deepEqual(board.getUnit(state, state.placements[0]).occupancy.tile, [1, 0]);
});

test("a rally point follows the range and facing of its own operator after a swap", () => {
    const operatorId = "char_249_mlyss";
    const owner = operator(operatorId, {
        summons: [{ id: "token_10030_mlyss_wtrman", limit: 1 }],
    });
    const forms = {
        NORMAL: configuration({ skillIndex: 2 }),
        GOLDEN: configuration({ skillIndex: 2, level: 60 }),
    };
    let match = makeMatch({
        definition: { operatorPool: pool([owner]), resolveOperator },
        loadouts: new Map([[owner, { operatorId, forms }]]),
    });
    const player = match.players[0].ref;
    match = acquireChess(match, player, normal(owner));
    match = acquireChess(match, player, normal(owner));
    match = place(match, bench(9), [2, 4], "RIGHT");
    match = place(match, bench(8), [7, 4], "RIGHT");
    const [first, second] = board.summons(player.get(match).board).toArray();
    const [a] = player.get(match).board.placements;
    const stack = bench(first.bench);
    assert.equal(canMove(match, player, { from: stack, to: destination([1, 4], null) }), false);
    match = place(match, stack, [3, 4], null);
    match = place(match, bench(second.bench), [8, 4], null);

    // 两个流形仍各在一名干员的攻击范围内，但换位后都离开了各自主人的范围。
    match = place(match, field(a), [7, 4], "RIGHT");
    assert.deepEqual(
        board
            .summons(player.get(match).board)
            .toArray()
            .map((group) => group.remaining),
        [1, 1],
    );
});

test("Stainless shares one device stack across field, bench and the locked formation", () => {
    const operatorId = "char_4072_ironmn";
    const summonId = "token_10027_ironmn_pile3";
    const owner = operator(operatorId, { summons: [{ id: summonId, limit: 2 }] });
    const reserve = operator("char_206_gnosis");
    const forms = {
        NORMAL: configuration({ skillIndex: 2 }),
        GOLDEN: configuration({ skillIndex: 2, level: 60 }),
    };
    let match = makeMatch({
        definition: { resolveOperator, operatorPool: pool([owner, reserve]) },
        loadouts: new Map([
            [owner, { operatorId, forms }],
            [reserve, { operatorId: "char_206_gnosis", forms }],
        ]),
    });
    const player = match.players[0].ref;
    match = acquireChess(match, player, normal(reserve));
    match = acquireChess(match, player, normal(owner));
    match = place(match, bench(8), [0, 0], "RIGHT");
    const stack = bench(8);
    match = place(match, stack, [1, 0], "RIGHT");
    match = place(match, stack, [2, 0], "RIGHT");
    const full = player.get(match).board;
    assert.equal(full.bench[8], null);
    assert.equal(board.remainingDeployments(full), full.deploymentLimit - 1);
    const [, device] = full.placements;
    match = board.move(match, player, { from: field(device), to: stack });
    const { plan } = lockFormation(match, 1, "TIMEOUT").phase;
    const locked = JSON.parse(JSON.stringify(plan)).battles[0].participants[0];
    const { formation } = locked;
    const [parent, token] = formation.placements;
    assert.deepEqual(token.unit, { type: "SUMMON", owner: parent.unit.chess, summonId });
    assert.deepEqual(formation.bench[8], token.unit);
    assert.equal(
        locked.chess.find((item) => item.id === formation.bench[9].chess).operatorId,
        "char_206_gnosis",
    );
});
