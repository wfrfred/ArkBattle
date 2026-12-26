import assert from "node:assert/strict";
import path from "node:path";
import { after } from "node:test";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import { createServer } from "vite";
import { sandboxDataPlugin } from "../sandbox-data-plugin.mjs";

// Round 01 opens with ground slugs on the bottom lane, even for a flying group.
export const sandboxOptions = {
    seed: 20261215,
    manual: true,
    mapId: "m02",
    templateId: "01",
    groupId: "enemy_1041_lazerd",
};

export function player(state) {
    const account = state.deployments.keys().find(ref => ref.id === "player");
    assert.ok(account);
    return account;
}

export function deploymentTiles(state, id) {
    const card = cards.all(state, player(state)).find((entry) => entry.unitDefinition.id === id);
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

const server = await createServer({
    root: path.resolve(import.meta.dirname, ".."),
    configFile: false,
    plugins: [sandboxDataPlugin()],
    ssr: { external: ["arkbattle", "arkbattle-web", "three"] },
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    logLevel: "error",
});

after(() => server.close());

export function loadSandbox(file) {
    return server.ssrLoadModule(`/src/${file}`);
}
