import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import * as THREE from "three";
import { BoardPresentation } from "arkbattle-web";
import { FxRenderer } from "arkbattle-web/fx";
import { SpineUnitRenderer } from "arkbattle-web/spine";
import { BattleProjection, projectUnitAppearance } from "arkbattle-web/integration";
import { step } from "arkbattle/core/battle/index.js";
import { relocate, remove, setPosition, update } from "arkbattle/core/unit/index.js";
import { appear, disappear } from "arkbattle/core/unit/capability/presence/index.js";
import { heal } from "arkbattle/core/battle/resource/hp/healing/index.js";
import { createWebServer } from "./web-server.mjs";
import { damage, parameters } from "../../battle/test/helpers/vitality.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { target } from "../../battle/test/helpers/scenario.js";

test("batched feedback keeps the hit point and air layer through relocation and removal", () => {
    const { state, ref } = target(battle(), [2, 1], { layer: { type: "AIR" } });
    const presentation = new BoardPresentation();
    const projection = new BattleProjection(state, presentation);
    const hit = damage(step(state, []), { source: null, target: ref, attackHit: null, parameters: parameters(20, "ARTS") }).state;
    const removed = remove(relocate(hit, ref, [4, 1]), ref, { reason: "SCRIPT" });
    projection.ingest(removed);
    const second = target(step(removed, []), [0, 0]);
    const injured = damage(second.state, { source: null, target: second.ref, attackHit: null, parameters: parameters(1, "TRUE") }).state;
    const healed = heal(injured, { source: null, target: second.ref, parameters: { power: 0.25, multiplier: 1 } }).state;
    projection.ingest(healed);
    const frame = () => presentation.frame(1);
    const first = frame();
    assert.deepEqual(first.floatingEvents.map(event => event.text), ["-20", "-1", "+0.25"]);
    assert.deepEqual(first.bursts.map(hit => [hit.key, hit.target.layer]), [["ARTS", "AIR"], ["PHYSICAL", "GROUND"], ["HEAL", "GROUND"]]);
    assert.deepEqual(first.bursts[0].target.position, [2, 1]);
    assert.deepEqual(frame(), first);
    presentation.acknowledge(first);
    assert.deepEqual(frame().bursts, []);
});

test("the last jump bounds interpolation only in its own interval", () => {
    const { state, ref } = target(battle(), [0, 0]);
    const presentation = new BoardPresentation();
    const projection = new BattleProjection(state, presentation);
    const halfway = () => presentation.frame(0.5).units[0].position;
    const moved = relocate(step(state, []), ref, [2, 0]);
    projection.ingest(moved);
    assert.deepEqual(halfway(), [2, 0]);
    const hidden = update(step(moved, []), ref, disappear());
    const appeared = update(hidden, ref, appear([5, 0]));
    const final = update(appeared, ref, setPosition([5.5, 0]));
    projection.ingest(final);
    assert.deepEqual(halfway(), [5.25, 0]);
    const next = update(step(final, []), ref, setPosition([6, 0]));
    projection.ingest(next);
    assert.deepEqual(halfway(), [5.75, 0]);
});

function scene(timeSeconds = 0, bursts = []) {
    return { timeSeconds, revision: 0, map: { tiles: [] }, units: [], projectiles: [], bursts };
}

function healBurst(sequence = 1, timeSeconds = 0) {
    const target = { position: [3, 1] };
    return { sequence, timeSeconds, source: "hits", key: "HEAL", target, position: target.position, mount: "hit" };
}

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
        tiles: { MIRE: "tile" }, projectiles: { arrow: "shot", bomb: "other", dart: "trail", flask: null }, hits: { HEAL: "burst" },
        projectileAreas: { flask: ["tile", "tile"] },
        unitSkillProjectiles: { brewer: { s1: ["flask"] } },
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
    const fx = new FxRenderer({ resourceBaseUrl: "https://fx.invalid/" });
    t.after(() => fx.dispose());
    return fx;
}

test("preloading a battle draws its first projectile and hit without fetching unrelated assets", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["archer"], skillIds: ["s2"], terrains: ["MIRE"] });
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(), heading: 0 };
    const map = { tiles: [{ col: 2, row: 1, terrain: "MIRE" }] };
    const frame = { ...scene(0, [healBurst()]), map };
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

test("a bodyless projectile acquires its area only on landing and restores it on seek", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["brewer"], equippedSkills: new Map([["brewer", "s1"]]), terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "p", kind: "flask", position: [2, 1] };
    const poses = [shot, { ...shot, key: "other", kind: "unknown" }];
    assert.deepEqual([...fx.sync({ ...scene(), projectiles: [shot] }, poses, () => 0, camera)], ["p"]);
    assert.equal(fx.group.children.length, 0);
    const landed = { ...shot, area: { startedAtSeconds: 1, origins: [[2, 1], [4, 1]] } };
    for (const revision of [0, 1]) {
        const frame = { ...scene(1 + revision), revision, projectiles: [landed] };
        fx.sync(frame, [], () => 0, camera);
        fx.sync(frame, [], () => 0, camera);
        assert.deepEqual(fx.group.children.map(group =>
            group.children[0].geometry.getAttribute("position").getX(0)), [1.75, 3.75]);
    }
    fx.sync({ ...scene(3), revision: 1, projectiles: [] }, [], () => 0, camera);
    assert.equal(fx.group.children.length, 0);
});

async function projectileFrames(t, prefab) {
    const fx = fixture(t, prefab);
    await fx.preload({ unitIds: [], skillIds: ["s2"], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(), heading: 0 };
    return tick => {
        const frame = scene(tick / 30);
        fx.sync(frame, [shot], () => 0, camera);
        const visible = [];
        fx.group.traverseVisible(object => { if (object.isMesh) visible.push(object.geometry); });
        return visible;
    };
}

test("static and animated tints use the same particle shader colour convention", async t => {
    const color = [0.25, 0.5, 0.75, 0.5];
    const materials = [
        { shader: "Torappu/Particles/Additive", colors: { _TintColor: color } },
        { shader: "Torappu/Particles/Ram/Disturb(CustomData)", colors: { _MainColor: color }, floats: { _Opacity: 0.5 } },
        { shader: "Torappu/Particles/Dissolve/Dissolve AB (VertexColor Major)", colors: { _TintColor: color } },
        { shader: "Particles/Standard Unlit", colors: { _Color: color } },
    ];
    const draw = await projectileFrames(t, {
        materials: materials.map(m => ({ ...m, textures: { _MainTex: { tex: "white" } } })),
        nodes: [
            { id: 0, parent: null, animator: { default: 0 } },
            ...materials.map((_, i) => ({
                id: i + 1, parent: 0, meshFilter: "builtin:Quad", meshRenderer: { materials: [i] },
            })),
        ],
        clips: [{ length: 1, sampleRate: 30, curves: [
            { node: 2, type: "MeshRenderer", property: "material._MainColor.a", keys: [[0, 0.5, 0.5, 0.5], [1, 1, 0.5, 0.5]] },
            { node: 3, type: "MeshRenderer", property: "material._TintColor.r", keys: [[0, 0, 1, 1], [1, 1, 1, 1]] },
        ] }],
    });
    draw(0);
    const tints = draw(15).map(g => Array.from(g.attributes.tint.array.slice(0, 4)));
    assert.deepEqual(tints, [[0.5, 1, 1.5, 1], [0.5, 1, 1.5, 0.75], [2, 2, 2, 0.5], color]);
});

test("catch-up emits a delayed burst even when the emitter ends between frames", async t => {
    const draw = await projectileFrames(t, {
        nodes: [{
            id: 0, parent: null, particleSystemRenderer: { materials: [0] },
            particleSystem: {
                lengthInSec: 0.1,
                InitialModule: { startLifetime: 0.2 },
                EmissionModule: { m_Bursts: [{ time: 0.04, countCurve: 1 }] },
            },
        }],
    });
    assert.equal(draw(0).length, 0);
    assert.equal(draw(0.12 * 30)[0]?.drawRange.count, 6);
});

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
    for (const tick of [1, 2, 3]) {
        const dart = { key: "proj:1", kind: "dart", position: new THREE.Vector3(tick, 0, 0), heading: 0 };
        const claimed = fx.sync(scene(tick / 30), [dart], () => 0, camera);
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
    const drawHit = revision => fx.sync({ ...scene(0, [healBurst()]), revision }, [], () => 0, camera);
    await fx.preload(plan);
    drawHit(0);
    assert.equal(fx.group.children.length, 0);
    await fx.preload(plan);
    drawHit(1);
    assert.equal(fx.group.children.length, 1);
});

test("AUE renders loaded attachments at scene anchors, leaves unknown shots to the stage and clears on seek", async t => {
    const fx = fixture(t);
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(1, 0.5, -2), heading: 0 };
    const shots = [shot, { ...shot, key: "proj:2", kind: "unknown" }];
    const map = { tiles: [{ col: 2, row: 1, terrain: "MIRE" }] };
    const frame = { ...scene(0, [healBurst()]), map };
    const draw = () => fx.sync(frame, shots, () => 0, camera);
    await setImmediate();
    assert.equal(draw().size, 0);
    await setImmediate();
    frame.timeSeconds = 0.2; // A 0.2 second catch-up frame exceeds the burst's lifetime.
    assert.deepEqual([...draw()], ["proj:1"]);
    draw();
    const visible = [];
    fx.group.traverseVisible(object => { if (object.isMesh) visible.push(object); });
    assert.equal(visible.length, 3, "tile, projectile and a single burst on the paused frame");
    const tile = visible.find(mesh => mesh.renderOrder < 0);
    const position = tile.geometry.getAttribute("position");
    assert.equal(position.getX(0), 1.75, "only the child offset is relative to the spawn point");
    fx.sync({ ...scene(0.2), revision: 1 }, [], () => 0, camera);
    assert.equal(fx.group.children.length, 0);
});

test("ground and unit contacts preserve order, sampled anchors and independent HP feedback", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["gunner"], skillIds: [], terrains: [] });
    const target = {
        key: "u", position: [2, 1], horizontalFacing: "LEFT", supported: true,
        tile: [2, 1], occupancySlot: "OCCUPANT",
    };
    const contact = { timeSeconds: 0, source: "projectileHits", key: "shell", mount: "hit" };
    const frame = scene(1, [
        { ...contact, sequence: 1, target: null, position: [3.25, 2.5] },
        { ...healBurst(2), target, position: target.position },
        { ...contact, sequence: 3, target, position: target.position },
        { sequence: 4, timeSeconds: 0, source: "prefab", key: "flash", mount: "root", target, position: target.position },
        { ...contact, sequence: 5, key: "unknown", target: null, position: [0, 0] },
    ]);
    const sampled = [];
    const mounts = { hitAnchor(unit, baseY) {
        sampled.push([unit.horizontalFacing, baseY]);
        return null;
    } };
    const draw = () => fx.sync(structuredClone(frame), [], () => 0.5, new THREE.PerspectiveCamera(), mounts);
    draw();
    draw();
    assert.deepEqual(sampled, [["LEFT", 0.5 + 0.465], ["LEFT", 0.5 + 0.465]]);
    assert.equal(fx.group.children.length, 6);
    const vertex = index => fx.group.children[index].children[0].geometry.getAttribute("position");
    assert.deepEqual([vertex(0).getX(0), vertex(0).getY(0), vertex(0).getZ(0)], [3, 0.5, -2]);
    assert.equal(vertex(3).getX(0), 1.75);
    assert.equal(vertex(5).getX(0), 1.75);
    assert.ok(Math.abs(vertex(5).getY(0) - 0.465) < 1e-6);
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
        const frame = { ...scene(), units };
        renderer.sync(units, () => 0, 0, camera, frame);
        fx.sync(frame, [], () => 0, camera);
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

function vertex(group, index = 0) {
    const positions = group.children[0].geometry.getAttribute("position");
    return new THREE.Vector3().fromBufferAttribute(positions, index).toArray();
}

test("a zero-height range turns local +X on the board below a raised unit", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const mount = { spawn: "GROUND_CENTER_WITH_ZERO_HEIGHT", rotate: "FOUR_DIRECTION", useBodyRotation: true };
    for (const [deployDirection, x, z, dx, dz] of [
        ["RIGHT", 2.25, -1, 0, -1], ["UP", 2, -1.25, -1, 0],
        ["LEFT", 1.75, -1, 0, 1], ["DOWN", 2, -0.75, 1, 0],
    ]) {
        const unit = { position: [2, 1], deployDirection, horizontalFacing: "LEFT", supported: true };
        const attachments = [{ key: "range", effect: "shield1", unit, mount }];
        fx.sync({ ...scene(), attachments }, [], () => 0.42, camera);
        const [range] = fx.group.children;
        assert.deepEqual(vertex(range), [x, 0, z]);
        assert.deepEqual(vertex(range, 2), [x + dx, 0, z + dz]);
    }
});

test("an explicit follow point tracks the displayed pose while a spawn point stays put", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const unit = { key: "guard", present: true, position: [2, 1], horizontalFacing: "LEFT", supported: true };
    const attachments = [{
        key: "aura", effect: "shield1", unit,
        mount: { spawn: "NONE", follow: "MUZZLE", rotate: "FLIP_TWO_SIDE" },
    }];
    const cast = {
        sequence: 1, timeSeconds: 0, source: "prefab", key: "shield1",
        target: unit, position: unit.position, mount: { spawn: "MP_SPECIAL_0" },
    };
    const spark = { ...cast, sequence: 2, mount: { follow: "SPECIAL_1" } };
    const pose = new THREE.Vector3(3, 2, -1);
    const mounts = { fxAnchor(unit, point, baseY) {
        assert.equal(baseY, 0.42 + 0.465);
        return point === "SPECIAL_1" ? pose.clone().addScalar(1) : pose;
    } };
    const draw = () => fx.sync({ ...scene(0, [cast, spark]), units: [unit], attachments }, [], () => 0.42, camera, mounts);
    draw();
    const [aura, flash, following] = fx.group.children;
    assert.deepEqual(vertex(aura, 2), [2.75, 3, -1]);
    pose.set(4, 3, -2);
    draw();
    assert.deepEqual(vertex(aura), [3.75, 3, -2]);
    assert.deepEqual(vertex(flash), [3.25, 2, -1]);
    assert.deepEqual(vertex(following), [5.25, 4, -1]);
});

test("missing muzzle and special points fall back to chest and feet above the terrain", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const unit = { position: [2, 1], supported: true };
    const attachments = ["MUZZLE_POINT", "MP_SPECIAL_1", "FOOT_POINT", "GROUND_CENTER"].map(spawn => ({
        key: spawn, effect: "shield1", unit, mount: { spawn },
    }));
    fx.sync({ ...scene(), attachments }, [], () => 0.5, new THREE.PerspectiveCamera());
    const [muzzle, special, foot, ground] = fx.group.children;
    assert.deepEqual(vertex(muzzle), [2.25, 1.425, -0.8].map(Math.fround));
    assert.deepEqual(vertex(special), [2.25, Math.fround(0.965), -1]);
    assert.deepEqual(vertex(foot), vertex(special));
    assert.deepEqual(vertex(ground), [2.25, 0.5, -1]);
});

test("a finite attachment stays finished until the key is released", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: [], skillIds: [], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const layer = { key: "once", effect: "burst", unit: { position: [2, 1] } };
    const draw = (time, attachments = [layer]) => {
        fx.sync({ ...scene(time), attachments }, [], () => 0, camera);
        return fx.group.children.length;
    };
    assert.equal(draw(0), 1);
    assert.equal(draw(2), 0);
    assert.equal(draw(3), 0);
    draw(3, []);
    assert.equal(draw(3, [{ ...layer, startedAtSeconds: 0 }]), 0, "seek past the end");
    draw(3, []);
    assert.equal(draw(3), 1);
});

test("cold snapshots restore multiple distinct loops, reuse survivors and remove stale layers", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const unit = { key: "u", present: true, position: [2, 1] };
    const camera = new THREE.PerspectiveCamera();
    const draw = (attachments, revision = 0) => fx.sync({
        ...scene(), revision, units: [unit], attachments,
    }, [], () => 0, camera);
    const first = { key: "first", effect: "shield1", unit };
    const second = { ...first, key: "second" };
    draw([first, second, first]);
    assert.equal(fx.group.children.length, 2);
    const [one, two] = fx.group.children;
    assert.equal(one.children[0].geometry.getAttribute("position").getX(0), 2.25);
    draw([{ ...second, unit: { ...unit, position: [3, 1] } }]);
    assert.equal(fx.group.children.length, 1);
    assert.equal(fx.group.children[0], two);
    assert.equal(two.children[0].geometry.getAttribute("position").getX(0), 3.25);
    const changed = { ...second, effect: "shield2" };
    draw([changed]);
    assert.equal(fx.group.children.length, 1);
    const replacement = fx.group.children[0];
    assert.notEqual(replacement, two);
    draw([changed], 1);
    assert.equal(fx.group.children.length, 1);
    assert.notEqual(fx.group.children[0], replacement);
    draw([], 1);
    assert.equal(fx.group.children.length, 0);
});

test("ready bursts survive catch-up, while only missing resources expire after 0.2 simulation seconds", async t => {
    const fx = fixture(t);
    const camera = new THREE.PerspectiveCamera();
    const draw = (time, bursts) => fx.sync(scene(time, bursts), [], () => 0, camera);
    await setImmediate();
    draw(0, [healBurst(1)]);
    assert.equal(fx.group.children.length, 0);
    await fx.preload({ unitIds: [], skillIds: [], terrains: [] });
    draw(1, []);
    assert.equal(fx.group.children.length, 0);
    draw(1, [healBurst(1), healBurst(2), healBurst(3)]);
    draw(1, [healBurst(2), healBurst(3)]);
    assert.equal(fx.group.children.length, 2);
    draw(5, []);
    assert.equal(fx.group.children.length, 0);
});

test("A to B to A flight uses settled offsets even across a stall and fractional redraws", async t => {
    const server = await createWebServer();
    t.after(() => server.close());
    const { ProjectileLayout } = await server.ssrLoadModule("/src/stage/projectiles.ts");
    const camera = new THREE.PerspectiveCamera();
    const a = { key: "a", position: [5, 0] };
    const b = { key: "b", position: [4, 0] };
    const source = { key: "s", position: [0, 0], supported: true, attackIndex: 2 };
    const steps = [a, b, a, a, null].map((target, i) => ({
        tick: i + 1, position: [[1, 2, 2, 3, 4][i], 0], target,
    }));
    const mounts = {
        launchAnchor(unit, shot, baseY) {
            assert.equal(unit.attackIndex, 2);
            assert.equal(shot.launchPose, "strike");
            assert.equal(baseY, 0.465);
            return new THREE.Vector3(0, 2, 0);
        },
        hitAnchor(unit) {
            return new THREE.Vector3(unit.position[0], unit.key === "a" ? 7 : 9, 0);
        },
    };
    const draw = (layout, tick, alpha, boundaries) => {
        const { position, target } = steps[tick - 1];
        const previousPosition = steps[tick - 2]?.position ?? source.position;
        const shot = {
            key: "shot", targetKey: target?.key, launchSource: source, launchPose: "strike",
            previousPosition, position: [previousPosition[0] + (position[0] - previousPosition[0]) * alpha, 0],
            boundaries,
        };
        const frame = { ...scene((tick - 1 + alpha) / 30), tick, alpha, projectiles: [shot] };
        return layout.place(frame, () => 0, camera, mounts)[0].position;
    };
    const split = new ProjectileLayout();
    for (const step of steps.slice(0, 3)) {
        draw(split, step.tick, 0.25, [step]);
        draw(split, step.tick, 0.75, []);
    }
    const batch = new ProjectileLayout();
    const first = draw(batch, 4, 0.5, steps.slice(0, 4));
    assert.ok(Math.abs(first.y - 16 / 3) < 1e-6);
    assert.deepEqual(draw(split, 4, 0.5, [steps[3]]), first);
    assert.deepEqual(draw(batch, 4, 0.5, steps.slice(0, 4)), first);
    assert.ok(Math.abs(draw(batch, 5, 1, [steps[4]]).y - 17 / 3) < 1e-6);
});
