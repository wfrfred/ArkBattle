import assert from "node:assert/strict";
import { test } from "node:test";
import { normal } from "arkbattle/content/terrain/definition.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { create as createTile } from "arkbattle/core/battlefield/map/tile.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import {
    acquireChess,
    boardTile,
    listPlacements,
    listSummons,
    move,
    previewMove,
    remainingDeployments,
} from "arkbattle-stronghold/core";
import { boardFromMap } from "arkbattle-stronghold";
import { buy, makeMatch, offer, operator } from "./helpers.js";

function recruit(definitions, definition = {}) {
    const match = makeMatch({
        definition,
        roster: [...new Set(definitions)],
        slots: definitions.map((item) => offer(item)),
    });
    return definitions.reduce((state, _, index) => buy(state, index), match);
}

function hand(match, bench) {
    return { bench, entry: match.players[0].formation.bench[bench] };
}

function place(match, from, tile, direction) {
    const next = move(match, 0, { from, to: { tile, direction } });
    assert.notEqual(next, match);
    return next;
}

test("hand order and source identity survive rejected moves, including a full bench", () => {
    const start = recruit([operator("a"), operator("b"), operator("c")], {
        benchSize: 3,
        initialDeploymentLimit: 2,
    });
    const first = hand(start, 2);
    let match = move(start, 0, { from: first, to: { bench: 0 } });
    assert.deepEqual(hand(match, 0).entry, first.entry);
    assert.equal(move(match, 0, { from: first, to: { tile: [0, 0] } }), match);

    match = place(match, hand(match, 0), [0, 0], "DOWN");
    match = place(match, hand(match, 1), [1, 0], "UP");
    assert.equal(move(match, 0, { from: hand(match, 2), to: { tile: [2, 0] } }), match);
    const [a, b] = listPlacements(match, 0);
    const swap = { from: { placement: a.id }, to: { tile: b.tile } };
    const preview = previewMove(match, 0, swap);
    const swapped = move(match, 0, swap);
    assert.deepEqual(swapped.players[0].formation, preview.formation);
    assert.deepEqual(listPlacements(swapped, 0), [
        { ...a, tile: b.tile },
        { ...b, tile: a.tile },
    ]);
    assert.deepEqual(listPlacements(match, 0), [a, b]);
    assert.equal(swapped.players[1], match.players[1]);
    const ready = { ...match, phase: { ...match.phase, ready: new Set([0]) } };
    assert.equal(previewMove(ready, 0, swap), null);
    assert.equal(move(ready, 0, swap), ready);
});

test("static terrain and the player's area constrain both sides of a swap", () => {
    function tile(placement, elevation) {
        return createTile({
            terrain: normal.create({}),
            initial: {
                placement,
                elevation,
                passability: "NONE",
                walkCost: 1,
                allowsBlocking: false,
                collision: null,
                siteCondition: null,
            },
        });
    }
    const high = tile("RANGED", "HIGHLAND");
    const low = tile("MELEE", "LOWLAND");
    const tiles = Tiles.empty().add(high).add(low).add(low).add(tile("NONE", "LOWLAND")).add(low);
    const board = {
        ...boardFromMap(createMap(1, 5, tiles, [], [])),
        inArea: (_, player, [x]) => (player === 0 ? x < 4 : x === 4),
    };
    let match = recruit(
        [
            operator("high", { placement: { position: "RANGED" } }),
            operator("low", { placement: { position: "MELEE" } }),
        ],
        { board },
    );
    match = place(match, hand(match, 9), [0, 0]);
    match = place(match, hand(match, 8), [1, 0]);
    const from = { placement: listPlacements(match, 0)[0].id };
    for (const tile of [
        [1, 0],
        [3, 0],
        [4, 0],
        [0, 1],
    ]) {
        assert.equal(move(match, 0, { from, to: { tile } }), match);
    }
    assert.equal(boardTile(match, 1, [4, 0]).placement, "MELEE");
    match = place(match, from, [2, 0]);
    assert.deepEqual(listPlacements(match, 0)[0].tile, [2, 0]);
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
    match = place(match, hand(match, 9), [1, 1], "RIGHT");
    match = place(match, hand(match, 8), [3, 1], "LEFT");
    const [a, b] = listPlacements(match, 0);
    const [first, second] = listSummons(match, 0);
    assert.notEqual(first.bench, second.bench);
    const stack = hand(match, first.bench);
    match = place(match, stack, [1, 2], "LEFT");
    match = place(match, stack, [3, 2], "UP");
    assert.equal(move(match, 0, { from: stack, to: { tile: [5, 2] } }), match);
    match = place(match, hand(match, second.bench), [3, 0], "DOWN");
    match = place(match, hand(match, second.bench), [1, 0], "RIGHT");
    const [, , a1, a2, b1, b2] = listPlacements(match, 0);
    assert.notEqual(a1.id, a2.id);
    const swap = { from: { placement: a.id }, to: { tile: b.tile } };
    assert.deepEqual(previewMove(match, 0, swap).recalled, [a1, b1]);
    match = move(match, 0, swap);
    assert.deepEqual(listPlacements(match, 0).slice(2), [a2, b2]);
    assert.deepEqual(
        listSummons(match, 0).map((group) => group.remaining),
        [1, 1],
    );

    match = place(match, { placement: a.id }, b.tile, "DOWN");
    assert.deepEqual(
        listSummons(match, 0).map((group) => group.remaining),
        [2, 1],
    );
    match = move(match, 0, { from: { placement: b.id }, to: { bench: 0 } });
    assert.deepEqual(hand(match, 0).entry, b.entry);
    assert.equal(listPlacements(match, 0).length, 1);
    assert.equal(listSummons(match, 0).length, 1);
    assert.deepEqual(
        match.players[0].formation.bench.filter((item) => item?.type === "SUMMON"),
        [a1.entry],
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
    match = place(match, hand(match, 1), [0, 0]);
    const from = { placement: listPlacements(match, 0)[0].id };
    assert.equal(listSummons(match, 0)[1].bench, null);
    assert.equal(move(match, 0, { from, to: { bench: 0 } }), match);
    match = place(match, from, [1, 0]);
    match = place(match, hand(match, 1), [1, 0]);
    assert.equal(listPlacements(match, 0).length, 2);
    assert.equal(remainingDeployments(match, 0), 0);
    assert.equal(hand(match, 1).entry.summonId, "second");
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
    match = place(match, hand(match, 9), [0, 0]);
    const stack = hand(match, 9);
    match = place(match, stack, [1, 0]);
    match = place(match, stack, [2, 0]);
    const [parent, a, b] = listPlacements(match, 0);
    const swap = { from: { placement: parent.id }, to: { tile: a.tile } };
    assert.equal(previewMove(match, 0, swap), null);
    assert.equal(move(match, 0, swap), match);
    match = place(match, { placement: a.id }, a.tile, "LEFT");
    assert.deepEqual(listPlacements(match, 0).slice(1), [{ ...a, direction: "LEFT" }, b]);
    const recall = { from: { placement: a.id }, to: { bench: 0 } };
    match = move(match, 0, recall);
    assert.equal(hand(match, 0).entry, null);
    assert.equal(listSummons(match, 0)[0].remaining, 2);
    match = place(match, stack, a.tile);
    assert.notEqual(listPlacements(match, 0).at(-1).id, a.id);
    assert.equal(move(match, 0, recall), match);
});

test("previewing a hidden pair restores the same promoted occupant without committing the move", () => {
    const elite = operator("elite", { isGolden: true });
    const pair = operator("a", { promotion: { target: elite, count: 2 } });
    let state = recruit([operator("one"), operator("two")], { benchSize: 2 });
    state = acquireChess(acquireChess(state, 0, pair), 0, pair);
    state = place(state, hand(state, 0), [0, 0]);
    const request = { from: hand(state, 1), to: { tile: [1, 0] } };
    const preview = previewMove(state, 0, request);
    const result = move(state, 0, request);
    request.to.tile[0] = 55;
    assert.deepEqual(result.players[0].formation, preview.formation);
    assert.equal(result.players[0].roundStats.promotions, 1);
    assert.equal(listPlacements(result, 0)[1].tile[0], 1);
});
