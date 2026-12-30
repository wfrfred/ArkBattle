import assert from "node:assert/strict";
import { test } from "node:test";
import { tide } from "arkbattle/content/terrain/condition.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import { create as createBattlefield } from "arkbattle/core/battlefield/state.js";
import { acquireChess, board } from "arkbattle-stronghold/core";
import { applyInput, lockFormation, previewMove } from "arkbattle-stronghold";
import { makeMatch, operator, pool, normal, tile } from "./helpers.js";

function recruit(definitions, board = {}) {
    return definitions.reduce(
        (match, chess) => acquireChess(match, match.players[0].ref, normal(chess)),
        makeMatch({ definition: { board, operatorPool: pool(definitions) } }),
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
    const start = recruit([operator("a"), operator("b"), operator("c")], {
        benchSize: 3,
        initialDeploymentLimit: 2,
    });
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
    const preview = previewMove(match, ref, swap);
    assert.deepEqual(preview.placements, [
        { id: a.ref.id, unit: a.unit, tile: [1, 0], direction: "DOWN" },
        { id: b.ref.id, unit: b.unit, tile: [0, 0], direction: "UP" },
    ]);
    const swapped = applyInput(match, ref, { type: "MOVE", move: swap });
    const after = ref.get(swapped).board;
    assert.deepEqual(
        after.placements.map((placement) => {
            const { tile, direction } = board.getUnit(after, placement).occupancy;
            return { id: placement.ref.id, unit: placement.unit, tile, direction };
        }),
        preview.placements,
    );
    assert.deepEqual(original.placements, [a, b]);
    assert.deepEqual(board.getUnit(original, a).occupancy.tile, [0, 0]);
    assert.deepEqual(board.getUnit(original, b).occupancy.tile, [1, 0]);
    assert.equal(swapped.players[1], match.players[1]);

    const replacement = ref.get(match).board.bench[2];
    const exchanged = place(match, bench(2), [0, 0], "LEFT");
    const state = ref.get(exchanged).board;
    assert.equal(state.bench[2], a.unit);
    const placed = board.placementAt(state, [0, 0], "OCCUPANT");
    assert.equal(placed.unit, replacement);
    assert.equal(board.getUnit(state, placed).occupancy.direction, "LEFT");

    const ready = applyInput(match, ref, { type: "READY", ready: true });
    assert.equal(previewMove(ready, ref, swap), null);
    assert.equal(applyInput(ready, ref, { type: "MOVE", move: swap }), ready);
});

test("static terrain and the player's area constrain both sides of a swap", () => {
    const high = tile("RANGED", "HIGHLAND");
    const low = tile("MELEE", "LOWLAND");
    const tiles = Tiles.empty()
        .add(high)
        .add(low)
        .add(tile("MELEE", "LOWLAND", tide))
        .add(low);
    const area = {
        battlefield: createBattlefield(createMap(1, 4, tiles, [], [])),
        inArea: (player, [x]) => (player.index === 0 ? x < 3 : x === 3),
    };
    let match = recruit(
        [
            operator("high", {
                placement: {
                    position: "RANGED",
                    accepts: ({ direction }) => direction === "RIGHT",
                },
            }),
            operator("low", {
                placement: {
                    position: "MELEE",
                    allowsSiteCondition: (condition) =>
                        condition === low.definition.initial.siteCondition || condition === tide,
                },
            }),
        ],
        area,
    );
    match = place(match, bench(9), [0, 0], "RIGHT");
    match = place(match, bench(8), [1, 0], "RIGHT");
    const [ranged, melee] = match.players[0].board.placements;
    const from = field(ranged);
    const swap = { from, to: destination([1, 0], "RIGHT") };
    assert.equal(board.move(match, match.players[0].ref, swap), match);
    assert.equal(board.getTile(match, match.players[0].ref, [0, 1]), undefined);
    assert.equal(board.getTile(match, match.players[0].ref, [3, 0]), undefined);
    assert.equal(board.getTile(match, match.players[1].ref, [3, 0]), low.definition.initial);
    const special = destination([2, 0], "RIGHT");
    assert.equal(board.move(match, match.players[0].ref, { from, to: special }), match);
    match = place(match, field(melee), special.tile, special.direction);
    match = place(match, from, [1, 0], "RIGHT");
    const state = match.players[0].board;
    assert.deepEqual(board.getUnit(state, state.placements[0]).occupancy.tile, [1, 0]);
});

test("swapping identical owners checks each summon against its own final facing and position", () => {
    const owner = operator("owner", {
        summons: [
            {
                id: "token",
                limit: 2,
                range: [
                    [0, 1],
                    [2, 1],
                ],
            },
        ],
    });
    let match = recruit([owner, owner]);
    match = place(match, bench(9), [1, 1], "RIGHT");
    match = place(match, bench(8), [3, 1], "LEFT");
    const [a, b] = match.players[0].board.placements;
    const [first, second] = board.summons(match.players[0].board).toArray();
    assert.notEqual(first.bench, second.bench);
    const stack = bench(first.bench);
    match = place(match, stack, [1, 2], "LEFT");
    match = place(match, stack, [3, 2], "UP");
    assert.equal(match.players[0].board.bench[first.bench], null);
    match = place(match, bench(second.bench), [3, 0], "DOWN");
    match = place(match, bench(second.bench), [1, 0], "RIGHT");
    const [, , a1, a2, b1, b2] = match.players[0].board.placements;
    assert.notEqual(a1.ref.id, a2.ref.id);
    const swap = { from: field(a), to: destination([3, 1], "RIGHT") };
    assert.deepEqual(previewMove(match, match.players[0].ref, swap).recalled, [a1, b1]);
    match = board.move(match, match.players[0].ref, swap);
    assert.deepEqual(match.players[0].board.placements.slice(2), [a2, b2]);
    assert.deepEqual(
        board
            .summons(match.players[0].board)
            .toArray()
            .map((group) => group.remaining),
        [1, 1],
    );

    match = place(match, field(a), [3, 1], "DOWN");
    assert.deepEqual(
        board
            .summons(match.players[0].board)
            .toArray()
            .map((group) => group.remaining),
        [2, 1],
    );
    match = board.move(match, match.players[0].ref, {
        from: field(b),
        to: bench(0),
    });
    assert.deepEqual(match.players[0].board.bench[0], b.unit);
    assert.equal(match.players[0].board.placements.length, 1);
    assert.equal(board.summons(match.players[0].board).toArray().length, 1);
    assert.deepEqual(
        match.players[0].board.bench.filter((item) => item?.type === "SUMMON"),
        [a1.unit],
    );
});

test("a full hand permits empty field moves, and a hidden group returns on the next vacancy", () => {
    const owner = operator("owner", {
        summons: [
            { id: "first", limit: 1, placement: { slot: "SUPPORT", deploymentCost: 0 } },
            { id: "second", limit: 1 },
        ],
    });
    let match = recruit([owner, operator("other")], { benchSize: 2, initialDeploymentLimit: 1 });
    match = place(match, bench(1), [0, 0], "RIGHT");
    const from = field(match.players[0].board.placements[0]);
    assert.equal(board.summons(match.players[0].board).toArray()[1].bench, null);
    assert.equal(board.move(match, match.players[0].ref, { from, to: bench(0) }), match);
    match = place(match, from, [1, 0], "RIGHT");
    match = place(match, bench(1), [1, 0], "RIGHT");
    assert.equal(match.players[0].board.placements.length, 2);
    assert.equal(board.remainingDeployments(match.players[0].board), 0);
    assert.equal(match.players[0].board.bench[1].definition.id, "second");
});

test("an explicit summon exchange must be legal, and manual returns merge into the existing stack", () => {
    const owner = operator("owner", {
        summons: [
            {
                id: "token",
                limit: 3,
                range: [
                    [1, 0],
                    [2, 0],
                ],
            },
        ],
    });
    let match = recruit([owner]);
    match = place(match, bench(9), [0, 0], "RIGHT");
    const stack = bench(9);
    match = place(match, stack, [1, 0], "RIGHT");
    match = place(match, stack, [2, 0], "RIGHT");
    const [parent, a, b] = match.players[0].board.placements;
    const swap = {
        from: field(parent),
        to: destination([1, 0], "RIGHT"),
    };
    assert.equal(previewMove(match, match.players[0].ref, swap), null);
    assert.equal(board.move(match, match.players[0].ref, swap), match);
    match = place(match, field(a), [1, 0], "LEFT");
    const turned = match.players[0].board;
    assert.deepEqual(turned.placements.slice(1), [a, b]);
    const { tile, direction } = board.getUnit(turned, a).occupancy;
    assert.deepEqual([tile, direction], [[1, 0], "LEFT"]);
    assert.equal(board.getUnit(turned, b).occupancy.direction, "RIGHT");
    const recall = { from: field(a), to: bench(0) };
    assert.deepEqual(previewMove(match, match.players[0].ref, recall).recalled, []);
    match = board.move(match, match.players[0].ref, recall);
    assert.equal(match.players[0].board.bench[0], null);
    assert.equal(board.summons(match.players[0].board).toArray()[0].remaining, 2);
    match = place(match, stack, [1, 0], "RIGHT");
    assert.notEqual(match.players[0].board.placements.at(-1).ref.id, a.ref.id);
    assert.equal(board.move(match, match.players[0].ref, recall), match);
});

test("preview places the original operator and only committing refills the bench and promotes", () => {
    const pair = operator("a", { golden: { id: "elite", requiredCopies: 2 } });
    let match = recruit([operator("one"), pair, pair], { benchSize: 1 });
    match = place(match, bench(0), [0, 0], "RIGHT");
    const request = { from: bench(0), to: destination([1, 0], "RIGHT") };
    const preview = previewMove(match, match.players[0].ref, request);
    assert.deepEqual(preview.bench, [null]);
    assert.deepEqual(preview.placements[1], {
        id: null,
        unit: match.players[0].board.bench[0],
        tile: request.to.tile,
        direction: request.to.direction,
    });

    const result = board.move(match, match.players[0].ref, request);
    const product = result.players[0].board.placements[1];
    assert.deepEqual(
        board.getUnit(result.players[0].board, product).occupancy.tile,
        request.to.tile,
    );
    assert.equal(product.unit.chess.get(result).form, pair.golden);
});

test("locking preserves reserve operators and links field summons to their bench group", () => {
    const owner = operator("owner", { summons: [{ id: "token", limit: 2 }] });
    let match = recruit([operator("reserve"), owner]);
    match = place(match, bench(8), [0, 0], "RIGHT");
    match = applyInput(match, match.players[0].ref, {
        type: "MOVE",
        move: { from: bench(8), to: destination([1, 0], null) },
    });
    const { plan } = lockFormation(match, 1, "TIMEOUT").phase;
    const lockedPlayer = JSON.parse(JSON.stringify(plan)).battles[0].participants[0];
    const { formation } = lockedPlayer;
    const reserve = lockedPlayer.chess.find((item) => item.operatorId === "reserve");
    assert.ok(reserve);
    assert.equal(reserve.id, match.players[0].board.bench[9].chess.id);
    assert.deepEqual(formation.bench[9], { type: "OPERATOR", chess: reserve.id });
    const [parent, token] = formation.placements;
    assert.deepEqual(token.unit, { type: "SUMMON", owner: parent.unit.chess, summonId: "token" });
    assert.deepEqual(formation.bench[8], token.unit);
    assert.equal(token.id, match.players[0].board.placements[1].ref.id);
    assert.deepEqual([token.tile, token.direction], [[1, 0], null]);
});
