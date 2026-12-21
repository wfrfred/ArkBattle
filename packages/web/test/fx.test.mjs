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

function fixture(t) {
    const manifest = {
        meshes: { triangle: "triangle.json" },
        textures: { white: { file: "white.webp", wrapU: "repeat", wrapV: "repeat" } },
        unitEffects: { guard: ["shield1", "shield2"], tower: ["hologram"], token_10039_ulpia_block: ["token_ulpia_buff_01"] },
        tiles: { MIRE: "tile" }, hits: { HEAL: "burst" },
        projectiles: { arrow: "shot", flask: null },
        projectileHits: { shell: ["flash", "tile"] },
        projectileAreas: { flask: ["tile", "tile"] },
        unitSkillProjectiles: { brewer: { s1: ["flask"] } },
        unitProjectiles: { gunner: ["shell"] }, skillProjectiles: { s2: ["arrow"] },
        prefabs: {},
    };
    const documents = {
        "/manifest.json": manifest,
        "/triangle.json": {
            format: "fx-mesh", version: 2, positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
            uv0: [0, 0, 1, 0, 0, 1], submeshes: [[0, 1, 2]],
            colors: [1, 1, 1, 0, 1, 1, 1, 0.5, 1, 1, 1, 1],
        },
    };
    for (const key of ["tile", "shot", "burst", "flash", "shield1", "shield2", "token_ulpia_buff_01"]) {
        const file = key + ".json";
        manifest.prefabs[key] = file;
        const loop = key !== "burst" && key !== "flash";
        const meshes = key === "burst" ? ["triangle"] : [];
        documents["/" + file] = {
            format: "fx-prefab", version: 1, key, root: 0, textures: ["white"], meshes,
            nodes: [{
                id: 0, parent: null, active: true,
                behaviours: [{ class: "ParticleEffect", fields: {
                    _isLoop: loop, _delayToPlay: key === "token_ulpia_buff_01" ? 0.05 : 0,
                } }],
                meshFilter: meshes[0] ?? "builtin:Quad", meshRenderer: { materials: [0] },
            }],
            materials: [{
                shader: "Legacy Shaders/Particles/Alpha Blended Premultiply",
                colors: { _TintColor: [1, 1, 1, 0.5] }, textures: { _MainTex: { tex: "white" } },
            }],
            stats: { duration: 0.1 },
        };
    }
    manifest.prefabs.hologram = "hologram.json";
    const panel = (id, z, order = 0) => ({
        id, parent: 1, pos: [0, 0.85, z], meshFilter: "builtin:Quad",
        meshRenderer: { materials: [0], m_SortingOrder: order },
    });
    documents["/hologram.json"] = {
        ...documents["/shield1.json"], key: "hologram",
        nodes: [
            { id: 0, parent: null }, { id: 1, parent: 0, name: "static_offset" },
            panel(2, 0.1), panel(3, -0.1), panel(4, 0.25, 1),
        ],
    };
    t.mock.method(globalThis, "fetch", async url => Response.json(documents[new URL(url).pathname]));
    t.mock.method(THREE.ImageLoader.prototype, "loadAsync", async () => ({ width: 1, height: 1 }));
    const fx = new FxRenderer({ resourceBaseUrl: "https://fx.invalid/" });
    t.after(() => fx.dispose());
    return fx;
}

function effects(fx) {
    return [...fx.frame.ground, ...fx.frame.over].map(item => item.effect);
}

function anchor(effect) {
    return effect.anchor.map(value => value === 0 ? 0 : Math.round(value * 1e6) / 1e6);
}

test("preload draws terrain, a known projectile and a hit immediately, leaving unknown shots to the stage", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["archer"], skillIds: ["s2"], terrains: ["MIRE"] });
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "proj:1", kind: "arrow", position: new THREE.Vector3(1, 0.5, -2), heading: 0.3 };
    const shots = [shot, { ...shot, key: "proj:2", kind: "unknown" }];
    const map = { tiles: [{ col: 2, row: 1, terrain: "MIRE" }] };
    const frame = { ...scene(0, [healBurst()]), map };
    assert.deepEqual([...fx.sync(frame, shots, () => 0, camera)], ["proj:1"]);
    assert.deepEqual(fx.frame.ground.map(item => anchor(item.effect)), [[2, 1, 0]]);
    assert.deepEqual(fx.frame.over.map(item => anchor(item.effect)).sort(), [[1, 2, -0.5], [3, 0.8, -0.46]]);
    const requests = fetch.mock.calls.map(call => new URL(call.arguments[0]).pathname);
    assert.deepEqual(requests.sort(), ["/burst.json", "/manifest.json", "/shot.json", "/tile.json", "/triangle.json"]);
    assert.equal(THREE.ImageLoader.prototype.loadAsync.mock.callCount(), 1);
    fx.sync({ ...scene(), revision: 1 }, [], () => 0, camera);
    assert.equal(effects(fx).length, 0);
});

test("a bodyless projectile acquires its area only on landing and restores it on seek", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["brewer"], equippedSkills: new Map([["brewer", "s1"]]), terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const shot = { key: "p", kind: "flask", position: [2, 1] };
    const poses = [shot, { ...shot, key: "other", kind: "unknown" }];
    assert.deepEqual([...fx.sync({ ...scene(), projectiles: [shot] }, poses, () => 0, camera)], ["p"]);
    assert.equal(effects(fx).length, 0);
    const landed = { ...shot, area: { startedAtSeconds: 1, origins: [[2, 1], [4, 1]] } };
    for (const revision of [0, 1]) {
        const frame = { ...scene(1 + revision), revision, projectiles: [landed] };
        fx.sync(frame, [], () => 0, camera);
        fx.sync(frame, [], () => 0, camera);
        assert.deepEqual(effects(fx).map(anchor), [[2, 1, 0], [4, 1, 0]]);
    }
    fx.sync({ ...scene(3), revision: 1, projectiles: [] }, [], () => 0, camera);
    assert.equal(effects(fx).length, 0);
});

test("a failed texture falls back for this battle and can load on the next preload", async t => {
    const fx = fixture(t);
    THREE.ImageLoader.prototype.loadAsync.mock.mockImplementationOnce(async () => { throw new Error("offline"); });
    const plan = { unitIds: [], skillIds: [], terrains: [] };
    const camera = new THREE.PerspectiveCamera();
    const drawHit = revision => fx.sync({ ...scene(0, [healBurst()]), revision }, [], () => 0, camera);
    await fx.preload(plan);
    drawHit(0);
    assert.equal(effects(fx).length, 0);
    await fx.preload(plan);
    drawHit(1);
    assert.equal(effects(fx).length, 1);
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
    assert.deepEqual(effects(fx).map(anchor), [
        [3.25, 2.5, -0.5], [3.25, 2.5, -0.5],
        [2, 0.8, -1.425], [2, 0.8, -1.425], [2, 0.8, -1.425], [2, 1, -0.965],
    ]);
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
    const draw = (units, time = 0) => {
        const frame = { ...scene(time), units };
        renderer.sync(units, () => 0, 0, camera, frame);
        fx.sync(frame, [], () => 0, camera);
        for (const key of fx.drawnBodies) renderer.hideBodyMarker(key);
    };
    draw([unit]);
    assert.deepEqual(visible(), ["RingGeometry"]);
    await fx.preload({ unitIds: [definitionId], skillIds: [], terrains: [] });
    draw([unit]);
    assert.deepEqual(visible(), ["RingGeometry"]);
    draw([unit], 0.1);
    assert.deepEqual(visible(), []);
    assert.equal(effects(fx).length, 1);
    renderer.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(2, 3, -1), new THREE.Vector3(0, -1, 0));
    assert.equal(renderer.pickUnit(ray), unit.key);
    draw([], 0.2);
    assert.equal(effects(fx).length, 0);
});

test("equal-order panels sort on either side of the unit while an explicit foreground order wins", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["tower"], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    camera.rotation.x = -Math.PI / 3;
    camera.updateMatrixWorld();
    const unit = { position: [2, 1], horizontalFacing: "RIGHT" };
    const attachments = [{ key: "tower", effect: "hologram", unit, mount: { spawn: "FOOT_POINT" } }];
    fx.sync({ ...scene(), attachments }, [], () => 0.42, camera);
    assert.deepEqual(fx.frame.ground.map(item => item.node), [2]);
    assert.deepEqual(fx.frame.over.map(item => item.node), [3, 4]);
});

test("a zero-height range faces the deployment direction below a raised unit", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const mount = { spawn: "GROUND_CENTER_WITH_ZERO_HEIGHT", rotate: "FOUR_DIRECTION", useBodyRotation: true };
    const unit = { position: [2, 1], deployDirection: "UP", horizontalFacing: "LEFT", supported: true };
    const attachments = [{ key: "range", effect: "shield1", unit, mount }];
    fx.sync({ ...scene(), attachments }, [], () => 0.42, camera);
    const [range] = effects(fx);
    assert.deepEqual(anchor(range), [2, 1, 0]);
    assert.equal(range.yaw, Math.PI / 2);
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
    assert.deepEqual(effects(fx).map(anchor).sort(), [[3, 1, -2], [3, 1, -2], [4, 0, -3]]);
    pose.set(4, 3, -2);
    draw();
    assert.deepEqual(effects(fx).map(anchor).sort(), [[3, 1, -2], [4, 2, -3], [5, 1, -4]]);
});

test("missing muzzle and special points fall back to chest and feet above the terrain", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: ["guard"], skillIds: [], terrains: [] });
    const unit = { position: [2, 1], supported: true };
    const attachments = ["MUZZLE_POINT", "MP_SPECIAL_1", "FOOT_POINT", "GROUND_CENTER"].map(spawn => ({
        key: spawn, effect: "shield1", unit, mount: { spawn },
    }));
    fx.sync({ ...scene(), attachments }, [], () => 0.5, new THREE.PerspectiveCamera());
    assert.deepEqual(fx.frame.ground.map(item => anchor(item.effect)), [[2, 1, -0.5]]);
    assert.deepEqual(fx.frame.over.map(item => anchor(item.effect)).sort(), [
        [2, 0.8, -1.425], [2, 1, -0.965], [2, 1, -0.965],
    ]);
});

test("a finite attachment stays finished until the key is released", async t => {
    const fx = fixture(t);
    await fx.preload({ unitIds: [], skillIds: [], terrains: [] });
    const camera = new THREE.PerspectiveCamera();
    const layer = { key: "once", effect: "burst", unit: { position: [2, 1] } };
    const draw = (time, attachments = [layer]) => {
        fx.sync({ ...scene(time), attachments }, [], () => 0, camera);
        return effects(fx).length;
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
    assert.equal(effects(fx).length, 2);
    const survivor = effects(fx)[1];
    draw([{ ...second, unit: { ...unit, position: [3, 1] } }]);
    assert.deepEqual(effects(fx).map(anchor), [[3, 1, 0]]);
    assert.equal(effects(fx)[0], survivor);
    const changed = { ...second, effect: "shield2" };
    draw([changed]);
    const [replacement] = effects(fx);
    assert.notEqual(replacement, survivor);
    draw([changed], 1);
    assert.equal(effects(fx).length, 1);
    assert.notEqual(effects(fx)[0], replacement);
    draw([], 1);
    assert.equal(effects(fx).length, 0);
});

test("ready bursts survive catch-up, while only missing resources expire after 0.2 simulation seconds", async t => {
    const fx = fixture(t);
    const camera = new THREE.PerspectiveCamera();
    const draw = (time, bursts) => fx.sync(scene(time, bursts), [], () => 0, camera);
    await setImmediate();
    draw(0, [healBurst(1)]);
    assert.equal(effects(fx).length, 0);
    await fx.preload({ unitIds: [], skillIds: [], terrains: [] });
    draw(1, []);
    assert.equal(effects(fx).length, 0);
    draw(1, [healBurst(1), healBurst(2), healBurst(3)]);
    draw(1, [healBurst(2), healBurst(3)]);
    assert.equal(effects(fx).length, 2);
    draw(5, []);
    assert.equal(effects(fx).length, 0);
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
