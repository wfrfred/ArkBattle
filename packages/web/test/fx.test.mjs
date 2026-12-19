import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import * as THREE from "three";
import { BoardPresentation, EMPTY_OVERLAY } from "arkbattle-web";
import { FxRenderer } from "arkbattle-web/fx";
import { extractSceneEvents } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";
import { target } from "../../battle/test/helpers/scenario.js";

test("only positive HP changes create impact cues, consumed once even when ticks are batched", () => {
    const { state, ref } = target(battle(), [2, 1], { layer: { type: "AIR" } });
    const presentation = new BoardPresentation();
    const damage = { type: "DAMAGE", targetUnitId: ref.id, amount: 20, damageType: "ARTS" };
    const heal = { type: "HEAL", targetUnitId: ref.id, amount: 0.25 };
    presentation.ingestEvents(extractSceneEvents({ ...state, events: [heal, { ...damage, amount: 0 }] }));
    const removal = { type: "UNIT_REMOVED", unitId: ref.id, unit: ref.get(state), reason: "DEATH" };
    presentation.ingestEvents(extractSceneEvents({ ...battle(), events: [damage, removal] }));
    const snapshot = { tick: 3, units: [], projectiles: [] };
    const frame = () => presentation.composeScene(snapshot, snapshot, 1, EMPTY_OVERLAY);
    const first = frame();
    assert.deepEqual(first.floatingEvents.map(event => event.text), ["+0.25", "0", "-20"]);
    assert.deepEqual(first.impacts.map(hit => [hit.kind, hit.target.layer]), [["HEAL", "AIR"], ["ARTS", "AIR"]]);
    assert.deepEqual(frame().impacts, []);
});

function fixture(t) {
    const manifest = {
        prefabs: { tile: "tile.json", shot: "shot.json", burst: "burst.json", other: "other.json" },
        tiles: { MIRE: "tile" }, projectiles: { arrow: "shot", bomb: "other" }, hits: { HEAL: "burst" },
        unitProjectiles: { caster: ["bomb"] }, skillProjectiles: { s2: ["arrow"] },
        textures: { white: { file: "white.webp", wrapU: "repeat", wrapV: "repeat" } },
    };
    const quad = { meshFilter: "builtin:Quad", meshRenderer: { materials: [0] } };
    const burst = {
        particleSystemRenderer: { materials: [0] },
        particleSystem: {
            InitialModule: { startLifetime: 0.1 },
            EmissionModule: { m_Bursts: [{ time: 0, countCurve: 1 }] },
        },
    };
    const prefab = (child) => ({
        format: "fx-prefab", version: 1, root: 0,
        nodes: [
            { id: 0, parent: null, pos: [4, 3, 0] },
            { id: 1, parent: 0, pos: [0.25, 0, 0], ...child },
        ],
        materials: [{ textures: { _MainTex: { tex: "white" } } }],
    });
    const documents = {
        "/manifest.json": manifest, "/tile.json": prefab(quad), "/shot.json": prefab(quad),
        "/burst.json": prefab(burst),
    };
    t.mock.method(globalThis, "fetch", async url => Response.json(documents[new URL(url).pathname]));
    t.mock.method(THREE.TextureLoader.prototype, "loadAsync", async () => new THREE.Texture());
    const fx = new FxRenderer({ resourceBaseUrl: "https://fx.invalid/", ticksPerSecond: 30 });
    t.after(() => fx.dispose());
    return fx;
}

test("preloading a battle draws its first projectile and hit without fetching unrelated assets", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["archer"], skillIds: ["s2"], terrains: ["MIRE"] });
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(), heading: 0 };
    const map = { tiles: [{ col: 2, row: 1, terrain: "MIRE" }] };
    const frame = { tick: 1, alpha: 0, map, impacts: [{ kind: "HEAL", target: { position: [3, 1] } }], units: [] };
    assert.deepEqual([...fx.sync(frame, [shot], () => 0, new THREE.PerspectiveCamera())], ["proj:1"]);
    assert.equal(fx.group.children.length, 3, "terrain, shot and hit on the first frame");
    const requests = fetch.mock.calls.map(call => new URL(call.arguments[0]).pathname);
    assert.deepEqual(requests.sort(), ["/burst.json", "/manifest.json", "/shot.json", "/tile.json"]);
    assert.equal(THREE.TextureLoader.prototype.loadAsync.mock.callCount(), 1);
});

test("a failed texture falls back for this battle and can load on the next preload", async t => {
    const fx = fixture(t);
    THREE.TextureLoader.prototype.loadAsync.mock.mockImplementationOnce(async () => { throw new Error("offline"); });
    const plan = { unitIds: [], skillIds: [], terrains: [] };
    const camera = new THREE.PerspectiveCamera();
    const impact = { kind: "HEAL", target: { position: [1, 1] } };
    const drawHit = () => fx.sync({ tick: 1, alpha: 0, units: [], map: { tiles: [] }, impacts: [impact] }, [], () => 0, camera);
    await fx.preload(plan);
    drawHit();
    assert.equal(fx.group.children.length, 0);
    await fx.preload(plan);
    drawHit();
    assert.equal(fx.group.children.length, 1);
});

test("AUE renders loaded attachments at scene anchors, leaves unknown shots to the stage and clears on seek", async t => {
    const fx = fixture(t);
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(1, 0.5, -2), heading: 0 };
    const shots = [shot, { ...shot, key: "proj:2", kind: "unknown" }];
    const map = { tiles: [{ col: 2, row: 1, terrain: "MIRE" }] };
    const frame = { tick: 7, alpha: 0, map, impacts: [{ kind: "HEAL", target: { position: [3, 1] } }], units: [] };
    const draw = () => fx.sync(frame, shots, () => 0, camera);
    await setImmediate();
    assert.equal(draw().size, 0);
    await setImmediate();
    frame.tick += 6; // A 0.2 second catch-up frame exceeds the burst's lifetime.
    assert.deepEqual([...draw()], ["proj:1"]);
    draw();
    const visible = [];
    fx.group.traverseVisible(object => { if (object.isMesh) visible.push(object); });
    assert.equal(visible.length, 3, "tile, projectile and a single burst on the paused frame");
    const tile = visible.find(mesh => mesh.renderOrder < 0);
    const position = tile.geometry.getAttribute("position");
    assert.equal(position.getX(0), 1.75, "only the child offset is relative to the spawn point");
    fx.sync({ ...frame, revision: 1, map: { tiles: [] }, impacts: [] }, [], () => 0, camera);
    assert.equal(fx.group.children.length, 0);
});
