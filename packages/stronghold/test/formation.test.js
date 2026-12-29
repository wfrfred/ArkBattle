import assert from "node:assert/strict";
import { test } from "node:test";
import { normal as normalSite, tide } from "arkbattle/content/terrain/condition.js";
import { normal as normalTerrain } from "arkbattle/content/terrain/definition.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { create as createTile } from "arkbattle/core/battlefield/map/tile.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import {
    acquireChess,
    boardTile,
    listPlacements,
    listSummons,
    move,
    remainingDeployments,
} from "arkbattle-stronghold/core";
import { applyInput, boardFromMap, previewMove } from "arkbattle-stronghold";
import { makeMatch, operator, pool, normal } from "./helpers.js";

function recruit(definitions, definition = {}) {
    return definitions.reduce(
        (match, chess) => acquireChess(match, match.players[0].ref, normal(chess)),
        makeMatch({ definition: { ...definition, operatorPool: pool(definitions) } }),
    );
}

function hand(match, bench) {
    return { bench, entry: match.players[0].formation.bench[bench] };
}

function place(match, from, tile, direction) {
    const next = move(match, match.players[0].ref, { from, to: { tile, direction } });
    assert.notEqual(next, match);
    return next;
}

test("hand order and source identity survive rejected moves, including a full bench", () => {
    const start = recruit([operator("a"), operator("b"), operator("c")], {
        benchSize: 3,
        initialDeploymentLimit: 2,
    });
    const first = hand(start, 2);
    let match = move(start, start.players[0].ref, {
        from: first,
        to: { bench: 0, replacement: null },
    });
    assert.deepEqual(hand(match, 0).entry, first.entry);
    assert.equal(
        move(match, match.players[0].ref, { from: first, to: { tile: [0, 0], direction: "DOWN" } }),
        match,
    );

    match = place(match, hand(match, 0), [0, 0], "DOWN");
    match = place(match, hand(match, 1), [1, 0], "UP");
    assert.equal(
        move(match, match.players[0].ref, {
            from: hand(match, 2),
            to: { tile: [2, 0], direction: "RIGHT" },
        }),
        match,
    );
    const [a, b] = listPlacements(match, match.players[0].ref);
    const swap = { from: { placement: a.id }, to: { tile: b.tile, direction: a.direction } };
    const preview = previewMove(match, match.players[0].ref, swap);
    const swapped = applyInput(match, match.players[0].ref, { type: "MOVE", move: swap });
    assert.deepEqual(listPlacements(swapped, swapped.players[0].ref), preview.formation.placements);
    assert.deepEqual(listPlacements(swapped, swapped.players[0].ref), [
        { ...a, tile: b.tile },
        { ...b, tile: a.tile },
    ]);
    assert.deepEqual(listPlacements(match, match.players[0].ref), [a, b]);
    assert.equal(swapped.players[1], match.players[1]);
    const replacement = { entry: hand(match, 2).entry, direction: "LEFT" };
    const exchanged = move(match, match.players[0].ref, {
        from: { placement: a.id },
        to: { bench: 2, replacement },
    });
    assert.equal(
        listPlacements(exchanged, exchanged.players[0].ref).find(
            (p) => p.entry.chess === replacement.entry.chess,
        ).direction,
        "LEFT",
    );

    const ready = applyInput(match, match.players[0].ref, { type: "READY", ready: true });
    assert.equal(previewMove(ready, ready.players[0].ref, swap), null);
    assert.equal(applyInput(ready, ready.players[0].ref, { type: "MOVE", move: swap }), ready);
});

test("static terrain and the player's area constrain both sides of a swap", () => {
    function tile(placement, elevation, siteCondition = normalSite) {
        return createTile({
            terrain: normalTerrain.create({}),
            initial: {
                placement,
                elevation,
                passability: "NONE",
                walkCost: 1,
                allowsBlocking: false,
                collision: null,
                siteCondition,
            },
        });
    }
    const high = tile("RANGED", "HIGHLAND");
    const low = tile("MELEE", "LOWLAND");
    const tiles = Tiles.empty()
        .add(high)
        .add(low)
        .add(tile("MELEE", "LOWLAND", tide))
        .add(low);
    const board = {
        ...boardFromMap(createMap(1, 4, tiles, [], [])),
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
                    allowsSiteCondition: (condition) => condition === tide,
                },
            }),
        ],
        { board },
    );
    match = place(match, hand(match, 9), [0, 0], "RIGHT");
    match = place(match, hand(match, 8), [1, 0], "RIGHT");
    const [ranged, melee] = listPlacements(match, match.players[0].ref);
    const from = { placement: ranged.id };
    const swap = { from, to: { tile: melee.tile, direction: ranged.direction } };
    assert.equal(move(match, match.players[0].ref, swap), match);
    assert.equal(boardTile(match, match.players[0].ref, [0, 1]), undefined);
    assert.equal(boardTile(match, match.players[0].ref, [3, 0]), undefined);
    assert.deepEqual(boardTile(match, match.players[1].ref, [3, 0]), {
        placement: "MELEE",
        elevation: "LOWLAND",
        passability: "NONE",
        siteCondition: null,
    });
    const special = { tile: [2, 0], direction: "RIGHT" };
    assert.equal(move(match, match.players[0].ref, { from, to: special }), match);
    match = place(match, { placement: melee.id }, special.tile, special.direction);
    match = place(match, from, melee.tile, "RIGHT");
    assert.deepEqual(listPlacements(match, match.players[0].ref)[0].tile, melee.tile);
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
    const [a, b] = listPlacements(match, match.players[0].ref);
    const [first, second] = listSummons(match, match.players[0].ref);
    assert.notEqual(first.bench, second.bench);
    const stack = hand(match, first.bench);
    match = place(match, stack, [1, 2], "LEFT");
    match = place(match, stack, [3, 2], "UP");
    assert.equal(hand(match, first.bench).entry, null);
    match = place(match, hand(match, second.bench), [3, 0], "DOWN");
    match = place(match, hand(match, second.bench), [1, 0], "RIGHT");
    const [, , a1, a2, b1, b2] = listPlacements(match, match.players[0].ref);
    assert.notEqual(a1.id, a2.id);
    const swap = { from: { placement: a.id }, to: { tile: b.tile, direction: a.direction } };
    assert.deepEqual(previewMove(match, match.players[0].ref, swap).recalled, [a1, b1]);
    match = move(match, match.players[0].ref, swap);
    assert.deepEqual(listPlacements(match, match.players[0].ref).slice(2), [a2, b2]);
    assert.deepEqual(
        listSummons(match, match.players[0].ref).map((group) => group.remaining),
        [1, 1],
    );

    match = place(match, { placement: a.id }, b.tile, "DOWN");
    assert.deepEqual(
        listSummons(match, match.players[0].ref).map((group) => group.remaining),
        [2, 1],
    );
    match = move(match, match.players[0].ref, {
        from: { placement: b.id },
        to: { bench: 0, replacement: null },
    });
    assert.deepEqual(hand(match, 0).entry, b.entry);
    assert.equal(listPlacements(match, match.players[0].ref).length, 1);
    assert.equal(listSummons(match, match.players[0].ref).length, 1);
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
    match = place(match, hand(match, 1), [0, 0], "RIGHT");
    const from = { placement: listPlacements(match, match.players[0].ref)[0].id };
    assert.equal(listSummons(match, match.players[0].ref)[1].bench, null);
    assert.equal(
        move(match, match.players[0].ref, { from, to: { bench: 0, replacement: null } }),
        match,
    );
    match = place(match, from, [1, 0], "RIGHT");
    match = place(match, hand(match, 1), [1, 0], "RIGHT");
    assert.equal(listPlacements(match, match.players[0].ref).length, 2);
    assert.equal(remainingDeployments(match, match.players[0].ref), 0);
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
    match = place(match, hand(match, 9), [0, 0], "RIGHT");
    const stack = hand(match, 9);
    match = place(match, stack, [1, 0], "RIGHT");
    match = place(match, stack, [2, 0], "RIGHT");
    const [parent, a, b] = listPlacements(match, match.players[0].ref);
    const swap = {
        from: { placement: parent.id },
        to: { tile: a.tile, direction: parent.direction },
    };
    assert.equal(previewMove(match, match.players[0].ref, swap), null);
    assert.equal(move(match, match.players[0].ref, swap), match);
    match = place(match, { placement: a.id }, a.tile, "LEFT");
    assert.deepEqual(listPlacements(match, match.players[0].ref).slice(1), [
        { ...a, direction: "LEFT" },
        b,
    ]);
    const recall = { from: { placement: a.id }, to: { bench: 0, replacement: null } };
    assert.deepEqual(previewMove(match, match.players[0].ref, recall).recalled, []);
    match = move(match, match.players[0].ref, recall);
    assert.equal(hand(match, 0).entry, null);
    assert.equal(listSummons(match, match.players[0].ref)[0].remaining, 2);
    match = place(match, stack, a.tile, "RIGHT");
    assert.notEqual(listPlacements(match, match.players[0].ref).at(-1).id, a.id);
    assert.equal(move(match, match.players[0].ref, recall), match);
});

test("preview places the original operator and only committing refills the bench and promotes", () => {
    const pair = operator("a", { golden: { id: "elite", requiredCopies: 2 } });
    let match = recruit([operator("one"), pair, pair], { benchSize: 1 });
    match = place(match, hand(match, 0), [0, 0], "RIGHT");
    const request = { from: hand(match, 0), to: { tile: [1, 0], direction: "RIGHT" } };
    const { formation } = previewMove(match, match.players[0].ref, request);
    assert.deepEqual(formation.bench, [null]);
    assert.deepEqual(formation.placements[1], {
        id: null,
        entry: request.from.entry,
        ...request.to,
    });

    const result = move(match, match.players[0].ref, request);
    const product = listPlacements(result, result.players[0].ref)[1];
    assert.deepEqual(product.tile, request.to.tile);
    assert.equal(result.players[0].inventory.chess.get(product.entry.chess).form, pair.golden);
});
