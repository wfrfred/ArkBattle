import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import * as THREE from "three";
import { BoardPresentation, EMPTY_OVERLAY } from "arkbattle-web";
import { FxRenderer } from "arkbattle-web/fx";
import { SpineUnitRenderer } from "arkbattle-web/spine";
import { extractSceneEvents, projectUnitAppearance } from "arkbattle-web/integration";
import { step } from "arkbattle/core/battle/index.js";
import { relocate, remove, setPosition, update } from "arkbattle/core/unit/index.js";
import { appear, disappear } from "arkbattle/core/unit/capability/presence/index.js";
import { heal } from "arkbattle/core/battle/resource/hp/healing/index.js";
import { projectBattleSnapshot } from "arkbattle-web/integration";
import { damage, parameters } from "../../battle/test/helpers/vitality.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { target } from "../../battle/test/helpers/scenario.js";

test("batched feedback keeps the hit point and air layer through relocation and removal", () => {
    const { state, ref } = target(battle(), [2, 1], { layer: { type: "AIR" } });
    const presentation = new BoardPresentation();
    const hit = damage(state, { source: null, target: ref, attackHit: null, parameters: parameters(20, "ARTS") }).state;
    const removed = remove(relocate(hit, ref, [4, 1]), ref, { reason: "SCRIPT" });
    presentation.ingestEvents(extractSceneEvents(removed));
    const second = target(step(removed, []), [0, 0]);
    const injured = damage(second.state, { source: null, target: second.ref, attackHit: null, parameters: parameters(1, "TRUE") }).state;
    const healed = heal(injured, { source: null, target: second.ref, parameters: { power: 0.25, multiplier: 1 } }).state;
    presentation.ingestEvents(extractSceneEvents(healed));
    const snapshot = projectBattleSnapshot(healed, id => id);
    const frame = () => presentation.composeScene(snapshot, snapshot, 1, EMPTY_OVERLAY);
    const first = frame();
    assert.deepEqual(first.floatingEvents.map(event => event.text), ["-20", "-1", "+0.25"]);
    assert.deepEqual(first.impacts.map(hit => [hit.kind, hit.target.layer]), [["ARTS", "AIR"], ["TRUE", "GROUND"], ["HEAL", "GROUND"]]);
    assert.deepEqual(first.impacts[0].target.position, [2, 1]);
    assert.deepEqual(frame().impacts, []);
});

test("the last jump bounds interpolation only in its own interval", () => {
    const { state, ref } = target(battle(), [0, 0]);
    const presentation = new BoardPresentation();
    const snapshot = s => projectBattleSnapshot(s, id => id);
    const halfway = (a, b) => presentation.composeScene(snapshot(a), snapshot(b), 0.5, EMPTY_OVERLAY).units[0].position;
    const moved = relocate(step(state, []), ref, [2, 0]);
    presentation.ingestEvents(extractSceneEvents(moved));
    assert.deepEqual(halfway(state, moved), [2, 0]);
    const hidden = update(step(moved, []), ref, disappear());
    const appeared = update(hidden, ref, appear([5, 0]));
    const final = update(appeared, ref, setPosition([5.5, 0]));
    presentation.ingestEvents(extractSceneEvents(final));
    assert.deepEqual(halfway(moved, final), [5.25, 0]);
    const next = update(step(final, []), ref, setPosition([6, 0]));
    presentation.ingestEvents(extractSceneEvents(next));
    assert.deepEqual(halfway(final, next), [5.75, 0]);
});

function fixture(t, projectile = {}) {
    const manifest = {
        meshes: { shield: "shield.json" },
        unitEffects: { guard: ["shield1", "shield2", "flash"], token_10039_ulpia_block: ["token_ulpia_buff_01"] },
        projectileHits: { shell: ["flash", "tile"], bomb: ["other"] },
        prefabs: {
            shield1: "one.json", shield2: "two.json", flash: "flash.json", tile: "tile.json",
            shot: "shot.json", burst: "burst.json", other: "other.json", trail: "trail.json",
            token_ulpia_buff_01: "two.json",
        },
        tiles: { MIRE: "tile" }, projectiles: { arrow: "shot", bomb: "other", dart: "trail" }, hits: { HEAL: "burst" },
        unitProjectiles: { caster: ["bomb"], gunner: ["shell"], scout: ["dart"] }, skillProjectiles: { s2: ["arrow"] },
        textures: { white: { file: "white.webp", wrapU: "repeat", wrapV: "repeat" } },
    };
    const quad = { meshFilter: "builtin:Quad", meshRenderer: { materials: [0] } };
    const burst = {
        particleSystemRenderer: { materials: [0], m_RenderMode: 4, m_Mesh: { mesh: "shield" } },
        particleSystem: {
            InitialModule: { startLifetime: 0.1 },
            EmissionModule: { m_Bursts: [{ time: 0, countCurve: 1 }] },
        },
    };
    const prefab = (child) => ({
        format: "fx-prefab", version: 1, root: 0,
        nodes: [
            { id: 0, parent: null, active: false, pos: [4, 3, 0] },
            { id: 1, parent: 0, pos: [0.25, 0, 0], ...child },
        ],
        materials: [{ textures: { _MainTex: { tex: "white" } } }],
    });
    const documents = {
        "/manifest.json": manifest, "/tile.json": prefab(quad), "/shot.json": prefab(quad),
        "/burst.json": { ...prefab(burst), meshes: ["shield"] }, "/flash.json": prefab(quad),
        "/trail.json": prefab({ trailRenderer: { materials: [0], m_Time: 1 } }),
        "/one.json": { ...prefab({ ...quad, meshFilter: "shield" }), meshes: ["shield"] },
        "/two.json": prefab(quad),
        "/shield.json": {
            format: "fx-mesh", version: 2, positions: [0,0,0, 1,0,0, 0,1,0],
            uv0: [0,0, 1,0, 0,1], submeshes: [[0,1,2]],
        },
    };
    const shot = documents["/shot.json"].materials[0];
    shot.floats = { _IntensityU: 0.1 };
    shot.textures._DissolveTex = { tex: "white" };
    shot.textures._DisturbTex = { tex: "white" };
    shot.textures._WeightTex = { tex: "white" };
    Object.assign(documents["/shot.json"], projectile);
    documents["/trail.json"].nodes[0].behaviours = [{ fields: { _delayToPlay: 0.02 } }];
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
    const frame = { tick: 1, alpha: 0, map, impacts: [{ type: "IMPACT", kind: "HEAL", target: { position: [3, 1] } }], units: [] };
    assert.deepEqual([...fx.sync(frame, [shot], () => 0, new THREE.PerspectiveCamera())], ["proj:1"]);
    assert.equal(fx.group.children.length, 3, "terrain, shot and hit on the first frame");
    assert.equal(fx.group.children[2].children[0].geometry.drawRange.count, 3, "burst uses the supplied triangle");
    const requests = fetch.mock.calls.map(call => new URL(call.arguments[0]).pathname);
    assert.deepEqual(requests.sort(), ["/burst.json", "/manifest.json", "/shield.json", "/shot.json", "/tile.json"]);
    assert.equal(THREE.TextureLoader.prototype.loadAsync.mock.callCount(), 1);
    const { uMain, uDiss, uDist, uAux } = fx.group.children[1].children[0].material.uniforms;
    assert.equal(uMain.value.source, uDiss.value.source);
    assert.equal(uMain.value.premultiplyAlpha, true);
    assert.equal(uDiss.value.premultiplyAlpha, false);
    assert.equal(uDist.value, uDiss.value);
    assert.equal(uAux.value, uDiss.value);
});

async function projectileFrames(t, prefab) {
    const fx = fixture(t, prefab);
    await fx.preload({ unitIds: [], skillIds: ["s2"], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(), heading: 0 };
    return tick => {
        const frame = { tick, alpha: 0, map: { tiles: [] }, units: [], impacts: [] };
        fx.sync(frame, [shot], () => 0, camera);
        const visible = [];
        fx.group.traverseVisible(object => { if (object.isMesh) visible.push(object.geometry); });
        return visible;
    };
}

test("trail-only particles emit a child per birth without drawing their own billboards", async t => {
    const burst = countCurve => ({ m_Bursts: [{ time: 0, countCurve }] });
    const draw = await projectileFrames(t, {
        nodes: [
            { id: 0, parent: null, particleSystemRenderer: { materials: [0], m_RenderMode: 5 },
              particleSystem: {
                  InitialModule: { startSpeed: 3, startSize: 0 }, EmissionModule: burst(2), TrailModule: { mode: 0, sizeAffectsWidth: false },
                  SubModule: { subEmitters: [{ type: 0, emitter: { node: 3 } }] },
              } },
            { id: 3, parent: 0, particleSystemRenderer: { materials: [0] },
              particleSystem: { InitialModule: {}, EmissionModule: burst(1) } },
        ],
    });
    draw(0);
    const counts = draw(1).map(g => g.drawRange.count).sort((a, b) => a - b);
    assert.equal(counts.length, 2, "no parent billboards");
    assert.equal(counts[0], 12, "two child quads");
    assert.ok(counts[1] > counts[0], "both trails accumulate segments");
});

test("a looping clip keeps a hidden particle branch alive and moves its mesh with the parent", async t => {
    const draw = await projectileFrames(t, {
        nodes: [
            { id: 0, parent: null, animator: { default: 0 } },
            { id: 1, parent: 0, active: false },
            { id: 2, parent: 1, pos: [1, 0, 0],
              particleSystemRenderer: { materials: [0], m_RenderMode: 4, m_Mesh: "builtin:Quad" },
              particleSystem: { InitialModule: {}, EmissionModule: { m_Bursts: [{ time: 0, countCurve: 1 }] } } },
        ],
        clips: [{ length: 1, sampleRate: 30, loop: true, curves: [
            { node: 1, type: "GameObject", property: "m_IsActive", keys: [[0, 0, null, null], [0.5, 1, null, null]] },
            { node: 1, type: "Transform", property: "localPosition.x", keys: [[0, 0, 2, 2], [1, 2, 2, 2]] },
        ] }],
    });
    draw(0);
    assert.equal(draw(14).length, 0);
    assert.equal(draw(15)[0].attributes.position.getX(0), 1.5);
});

test("a delayed trail suppresses the fallback while waiting and collecting its first point", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["scout"], skillIds: [], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const frame = { alpha: 0, map: { tiles: [] }, units: [], impacts: [] };
    for (const tick of [1, 2, 3]) {
        const dart = { key: "proj:1", kind: "dart", position: new THREE.Vector3(tick, 0, 0), heading: 0 };
        const claimed = fx.sync({ ...frame, tick }, [dart], () => 0, camera);
        assert.ok(claimed.has(dart.key));
        const visible = [];
        fx.group.traverseVisible(object => { if (object.isMesh) visible.push(object); });
        assert.equal(visible.length, tick === 3 ? 1 : 0);
    }
});

test("a failed texture falls back for this battle and can load on the next preload", async t => {
    const fx = fixture(t);
    THREE.TextureLoader.prototype.loadAsync.mock.mockImplementationOnce(async () => { throw new Error("offline"); });
    const plan = { unitIds: [], skillIds: [], terrains: [] };
    const camera = new THREE.PerspectiveCamera();
    const impact = { type: "IMPACT", kind: "HEAL", target: { position: [1, 1] } };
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
    const frame = { tick: 7, alpha: 0, map, impacts: [{ type: "IMPACT", kind: "HEAL", target: { position: [3, 1] } }], units: [] };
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

test("ground and unit contacts preserve order, sampled anchors and independent HP feedback", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["gunner"], skillIds: [], terrains: [] });
    const target = { key: "u", position: [2, 1] };
    const contact = { type: "PROJECTILE_IMPACT", projectileKey: "proj:1", kind: "shell" };
    const frame = {
        tick: 1, alpha: 0, map: { tiles: [] }, units: [{ ...target, position: [8, 1] }],
        impacts: [
            { ...contact, target: null, position: [3.25, 2.5] },
            { type: "IMPACT", kind: "HEAL", target },
            { ...contact, target, position: target.position },
            { type: "UNIT_EFFECT", effect: "flash", target },
            { ...contact, kind: "unknown", target: null, position: [0, 0] },
        ],
    };
    const mounts = { hitAnchor: unit => unit.key ? new THREE.Vector3(8, 0, -1) : null };
    const draw = () => fx.sync(frame, [], () => 0.5, new THREE.PerspectiveCamera(), mounts);
    draw();
    draw();
    assert.equal(fx.group.children.length, 6);
    const vertex = index => fx.group.children[index].children[0].geometry.getAttribute("position");
    assert.deepEqual([vertex(0).getX(0), vertex(0).getY(0), vertex(0).getZ(0)], [3, 0.5, -2]);
    assert.equal(vertex(3).getX(0), 1.75);
    assert.equal(vertex(5).getX(0), 1.75);
});

test("an effect body replaces its ground marker without losing selection or leaking across removal", async t => {
    const fx = fixture(t);
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "https://spine.invalid/",
        loadResources: async () => { throw new Error("no models"); },
    });
    t.after(() => renderer.dispose());
    const definitionId = "token_10039_ulpia_block";
    const unit = {
        ...projectUnitAppearance({ id: definitionId, profession: { base: "TOKEN" } }, {
            bodyEffects: new Map([[definitionId, "token_ulpia_buff_01"]]),
        }),
        key: "unit:1", definitionId, present: true, position: [2, 1], statuses: [],
        side: "ALLY", skill: null, layer: "GROUND", hitFlash: 0, attackPulse: 0,
    };
    const visible = () => {
        const meshes = [];
        renderer.group.traverseVisible(node => {
            if (node.isMesh && node.material.visible) meshes.push(node.geometry.type);
        });
        return meshes;
    };
    const camera = new THREE.PerspectiveCamera();
    const draw = units => {
        renderer.sync(units, () => 0, 0, camera);
        fx.sync({ tick: 1, alpha: 0, units, map: { tiles: [] } }, [], () => 0, camera);
        for (const key of fx.drawnBodies) renderer.hideBodyMarker(key);
    };
    draw([unit]);
    assert.deepEqual(visible(), ["RingGeometry"]);
    await fx.preload({ unitIds: [definitionId], skillIds: [], terrains: [] });
    draw([unit]);
    assert.deepEqual(visible(), []);
    assert.equal(fx.group.children.length, 1);
    renderer.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(2, 3, -1), new THREE.Vector3(0, -1, 0));
    assert.equal(renderer.pickUnit(ray), unit.key);
    draw([]);
    assert.equal(fx.group.children.length, 0);
});

test("cold snapshots restore multiple distinct loops, reuse survivors and remove stale layers", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const unit = { key: "u", present: true, position: [2, 1] };
    const camera = new THREE.PerspectiveCamera();
    const draw = (loopEffects, revision = 0) => fx.sync({
        tick: 1, revision, alpha: 0, map: { tiles: [] }, units: [{ ...unit, loopEffects }],
    }, [], () => 0, camera);
    draw(["shield1", "shield2", "shield1"]);
    assert.equal(fx.group.children.length, 2);
    const [one, two] = fx.group.children;
    assert.equal(one.children[0].geometry.getAttribute("position").getX(0), 2.25);
    draw(["shield2"]);
    assert.equal(fx.group.children.length, 1);
    assert.equal(fx.group.children[0], two);
    draw(["shield2"], 1);
    assert.equal(fx.group.children.length, 1);
    assert.notEqual(fx.group.children[0], two);
    draw([], 1);
    assert.equal(fx.group.children.length, 0);
});
