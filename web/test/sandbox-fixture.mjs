import assert from "node:assert/strict";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";

// Round 01 opens with ground slugs on the bottom lane, even for a flying group.
export const sandboxOptions = {
    seed: 20261215,
    manual: true,
    mapId: "m02",
    templateId: "01",
    groupId: "enemy_1041_lazerd",
};

export function deploymentTiles(state, id) {
    const card = cards.all(state).find((entry) => entry.unitDefinition.id === id);
    assert.ok(card, `missing card ${id}`);
    const tiles = cards.positions(state, cards.ref(card));
    assert.ok(tiles.length, `no legal deployment for ${id}`);
    return tiles;
}

export function entranceTile(state) {
    const lane = deploymentTiles(state, "char_208_melan").filter(([, row]) => row === 0);
    assert.ok(lane.length);
    return lane.at(-1);
}

export function startPaused(controller) {
    controller.togglePause();
    controller.togglePause();
}
