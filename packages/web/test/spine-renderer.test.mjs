import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { SpineUnitRenderer, loadSpineResources } from "arkbattle-web/spine";

const resource = {
    skeleton: "model.skel",
    atlas: "model.atlas",
    textures: ["model.png"],
    premultipliedAlpha: true,
    animations: {
        idle: "idle",
        attack: "attack",
        deploy: "deploy",
        die: "die",
        move: "move",
        stun: "stun",
        skills: { 0: { loop: "skill" } },
    },
};
const otherResource = { ...resource, skeleton: "other.skel" };
const fakeRuntime = () => {
    const actors = [];
    let disposed = false;
    return {
        actors,
        get disposed() {
            return disposed;
        },
        resolveClips(model) {
            return {
                duration: name => name === "attack" ? (model.skeleton.endsWith("other.skel") ? 1 : 0.5) : undefined,
            };
        },
        async create(model) {
            if (model.skeleton === "bad.skel") {
                throw new Error("missing model");
            }
            const actor = {
                model,
                object: new THREE.Group(),
                headHeight: model.skeleton === "other.skel" ? 0.7 : 1.6,
                log: [],
                disposed: false,
                sample(clip) {
                    this.log.push(clip);
                },
                setFacing(mirror) {
                    this.mirror = mirror;
                },
                setOpacity(opacity) {
                    this.opacity = opacity;
                },
                setVisible(visible) {
                    this.object.visible = visible;
                },
                dispose() {
                    this.disposed = true;
                    this.object.removeFromParent();
                },
            };
            actors.push(actor);
            return actor;
        },
        render() {},
        dispose() {
            disposed = true;
        },
    };
};

function unit(key = "u:1", definitionId = "model", overrides = {}) {
    return {
        key,
        id: 1,
        definitionId,
        label: definitionId,
        side: "ALLY",
        role: "OPERATOR",
        visualKind: "OPERATOR",
        occupancySlot: "OCCUPANT",
        profession: "GUARD",
        rank: null,
        layer: "GROUND",
        position: [0, 0],
        tile: [0, 0],
        deployDirection: "LEFT",
        horizontalFacing: "LEFT",
        present: true,
        radius: 0.3,
        hp: null,
        skill: null,
        ep: null,
        statuses: [],
        draggable: false,
        attackPulse: 0,
        hitFlash: 0,
        clip: sample("idle", 0, true),
        ...overrides,
    };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
const surface = () => 0;
function sample(name, localSeconds, loop = false) {
    return { name, loop, localSeconds };
}
function frame(renderer, units, timeSeconds, departures = [], revision = 1) {
    renderer.sync(units, surface, 0, undefined, { units, timeSeconds, departures, revision });
    renderer.group.updateMatrixWorld(true);
}
function ray(x = 0) {
    return new THREE.Raycaster(new THREE.Vector3(x, 3, 0), new THREE.Vector3(0, -1, 0));
}

test("Spine preloads the planned view or both if facing is undecided, without creating actors", async () => {
    const runtime = fakeRuntime();
    const batches = [];
    runtime.preload = async (models) => {
        batches.push(models);
        throw new Error("missing model");
    };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({
            resolve: (id) => id === "model" ? { front: resource, back: otherResource } : undefined,
        }),
        loadRuntime: () => runtime,
    });
    const unit = { definitionId: "model" };
    await renderer.preload([unit, { definitionId: "unknown" }, unit]);
    await renderer.preload([{ ...unit, deployDirection: "UP" }]);
    await renderer.preload([{ ...unit, deployDirection: "RIGHT" }]);
    await renderer.preload([]);
    assert.deepEqual(batches, [[resource, otherResource], [otherResource], [resource], []]);
    assert.equal(runtime.actors.length, 0);
    renderer.dispose();
});

test("preload shares the binding across views and exposes model lengths synchronously", async t => {
    const runtime = fakeRuntime();
    const requests = [];
    const resources = await loadSpineResources("https://example.test/", async url => {
        if (url.endsWith("/manifest.json")) {
            return Response.json({ units: {
                model: { front: resource, back: otherResource, binding: "bindings/model.json" },
                bench: { front: resource, binding: "bindings/bench.json" },
            } });
        }
        requests.push(url);
        return Response.json({ enemy: { modes: [
            { name: "Default", idle: "idle", actions: { cast: { body: "skill" } } },
        ] } });
    });
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused", loadResources: async () => resources, loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    const pending = renderer.resolveAnimation("model", null, null);
    assert.ok(pending instanceof Promise);
    await renderer.preload([{ definitionId: "model" }]);
    const front = renderer.resolveAnimation("model", "LEFT", null);
    const back = renderer.resolveAnimation("model", "UP", 0);
    assert.equal(front.duration("attack"), 0.5);
    assert.equal(back.duration("attack"), 1);
    assert.equal(back.duration("unknown"), undefined);
    assert.equal(front.binding.animations.modes.Default.actions.cast.body, "skill");
    assert.equal((await pending).binding, back.binding);
    assert.equal(front.binding, back.binding);
    assert.equal(renderer.resolveAnimation("unknown", null, null), undefined);
    assert.deepEqual(requests, ["https://example.test/bindings/model.json"]);
    assert.equal(runtime.actors.length, 0);
});

test("late actors first display the current sample and retired creations cannot replace it", async t => {
    const runtime = fakeRuntime();
    const pending = Promise.withResolvers();
    const create = runtime.create;
    runtime.create = async model => {
        const actor = await create(model);
        await pending.promise;
        return actor;
    };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => ({ front: resource, back: otherResource }) }),
        loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    await renderer.preload([]);
    const first = { ...unit(), clip: sample("deploy", 0) };
    frame(renderer, [first], 0);
    const turned = { ...first, deployDirection: "UP", clip: sample("attack", 0.1) };
    frame(renderer, [turned], 0.1);
    pending.resolve();
    await flush();
    const [stale, current] = runtime.actors;
    assert.equal(stale.disposed, true);
    assert.equal(current.object.parent, null);
    assert.deepEqual(current.log, []);
    frame(renderer, [{ ...turned, clip: sample("attack", 0.2) }], 0.2);
    assert.deepEqual(current.log, [sample("attack", 0.2)]);
    assert.ok(current.object.parent);
});

test("a new revision retries failed and pending actors for the same unit key", async t => {
    const runtime = fakeRuntime();
    const create = runtime.create;
    const pending = Promise.withResolvers();
    let loaded = false;
    let attempts = 0;
    runtime.preload = async models => {
        loaded = models.includes(resource);
    };
    runtime.create = async model => {
        attempts++;
        if (!loaded) throw new Error("missing model");
        const actor = await create(model);
        if (attempts === 2) await pending.promise;
        return actor;
    };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => ({ front: resource }) }),
        loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    const units = [unit()];
    await renderer.preload([]);
    frame(renderer, units, 0);
    await flush();
    frame(renderer, units, 0);
    assert.equal(attempts, 1);
    await renderer.preload(units);
    frame(renderer, units, 0, [], 2);
    await flush();
    assert.equal(attempts, 2);
    frame(renderer, units, 0, [], 3);
    await flush();
    pending.resolve();
    await flush();
    frame(renderer, units, 0, [], 3);
    const [stale, current] = runtime.actors;
    assert.equal(stale.disposed, true);
    assert.deepEqual(current.log, [units[0].clip]);
    assert.ok(current.object.parent);
});

test("optional Spine renderer retains tactical picking with missing art or failed model", async () => {
    const emptyRuntime = fakeRuntime();
    const fallback = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => undefined }),
        loadRuntime: () => emptyRuntime,
    });
    await fallback.preload([{ definitionId: "model" }]);
    frame(fallback, [unit()], 0);
    assert.equal(emptyRuntime.actors.length, 0);
    assert.equal(fallback.pickUnit(ray()), "u:1");
    fallback.dispose();

    const runtime = fakeRuntime();
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({
            resolve: (id) =>
                id === "bad" ? { front: { ...resource, skeleton: "bad.skel" } } : undefined,
        }),
        loadRuntime: async () => runtime,
    });
    await flush();
    frame(renderer, [unit("u:1", "bad")], 0);
    await flush();
    frame(renderer, [unit("u:1", "bad")], 1);
    assert.equal(renderer.pickUnit(ray()), "u:1");
    assert.equal(runtime.actors.length, 0);
    renderer.dispose();
    assert.equal(runtime.disposed, true);
});

test("mounts honor launch samples, indices and mirrored static offsets without borrowing a newer pose", async t => {
    const runtime = fakeRuntime();
    const mounts = {
        muzzle: { bone: "Muzzle", offset: [1, 0, 0] },
        hit: { bone: "Hit", offset: [0.5, 0.25, -0.5] },
        projectiles: { special: { points: [{ offset: [0, 1, 0] }, { offset: [0, 2, 0] }] } },
    };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "https://example.test/",
        loadResources: base => loadSpineResources(base, async () =>
            Response.json({ units: { model: { front: { ...resource, mounts },
                back: { ...otherResource, mounts, modelScale: 2 } } } })),
        loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    await renderer.preload([]);
    const source = { ...unit(), clip: sample("attack", 0.1) };
    const launch = (launchSource, launchPose, kind = "normal") =>
        renderer.launchAnchor(source, { kind, launchSource, launchPose }, 0).toArray();
    frame(renderer, [source], 0);
    await flush();
    const [actor] = runtime.actors;
    actor.bonePosition = (bone, pose) =>
        bone === "Muzzle" ? new THREE.Vector3(pose === "strike" ? -2 : -3, 1, 0) : null;
    frame(renderer, [source], 1.2);
    assert.deepEqual(launch(source, "strike"), [-2, 1, 0]);
    assert.deepEqual(launch(source, "current"), [-3, 1, 0]);
    assert.deepEqual(renderer.fxAnchor(source, "MUZZLE", 1).toArray(), [-3, 2, 0]);
    assert.deepEqual(renderer.fxAnchor(source, "HIT", 1).toArray(), [-0.5, 1.25, -0.5]);
    assert.equal(renderer.fxAnchor(source, "HEAD", 1), null);
    assert.deepEqual(launch({ ...source, attackIndex: 0 }, "strike", "special"), [0, 1, 0]);
    assert.deepEqual(launch({ ...source, attackIndex: 1 }, "strike", "special"), [0, 2, 0]);
    assert.deepEqual(renderer.hitAnchor(source, 1).toArray(), [-0.5, 1.25, -0.5]);
    actor.bonePosition = () => new THREE.Vector3(99, 99, 99);
    const later = { ...source, clip: sample("attack", 0.3), position: [3, 1] };
    frame(renderer, [later], 1.4);
    assert.deepEqual(launch(source, "current"), [-1, 0, 0]);
    assert.deepEqual(renderer.hitAnchor(source, 1).toArray(), [-0.5, 1.25, -0.5]);
    assert.deepEqual(launch({ ...later, clip: undefined }, "strike"), [2, 0, -1]);
    assert.deepEqual(launch({ ...later, horizontalFacing: "RIGHT" }, "strike"), [4, 0, -1]);
    actor.bonePositionAt = (bone, pose, clip, mirror) => {
        assert.deepEqual([bone, pose, clip, mirror], ["Muzzle", "strike", source.clip, true]);
        return new THREE.Vector3(1, 1, -1);
    };
    frame(renderer, [{ ...later, clip: sample("idle", 0, true) }], 1.6);
    assert.deepEqual(launch(source, "strike"), [-2, 1, 0]);
    assert.deepEqual(actor.log.at(-1), sample("idle", 0, true));
    assert.deepEqual(launch({ ...source, deployDirection: "UP" }, "strike"), [-2, 0, 0]);
    frame(renderer, [], 1.7);
    assert.deepEqual(launch(source, "strike"), [-1, 0, 0]);
    assert.deepEqual(renderer.hitAnchor(source, 1).toArray(), [-0.5, 1.25, -0.5]);
});

test("named FX mounts sample current bones and fall back to mirrored world offsets", async t => {
    const runtime = fakeRuntime();
    const named = {
        HEAD: { bone: "Head", offset: [0, 1, 0] },
        SPECIAL_23: { bone: "Missing", offset: [0.5, 1, -0.25] },
        SPECIAL_0: { offset: [1, null, 2] },
    };
    const front = { ...resource, modelScale: 2, mounts: { named } };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "https://example.test/",
        loadResources: base => loadSpineResources(base, async () =>
            Response.json({ units: { model: { front } } })),
        loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    await renderer.preload([]);
    const source = unit("u:1", "model", { position: [3, 1], clip: sample("attack", 0.1) });
    frame(renderer, [source], 0);
    await flush();
    runtime.actors[0].bonePosition = (bone, pose) =>
        bone === "Head" && pose === "current" ? new THREE.Vector3(3.5, 2, -1) : null;
    frame(renderer, [source], 1);
    const anchor = name => renderer.fxAnchor(source, name, 0.5);
    assert.deepEqual(anchor("HEAD").toArray(), [3.5, 2.5, -1]);
    assert.deepEqual(anchor("SPECIAL_23").toArray(), [2, 2.5, -1.5]);
    assert.equal(anchor("SPECIAL_0"), null);
    assert.equal(anchor("SPECIAL_1"), null);
    assert.equal(anchor("constructor"), null);
});

test("Spine follows absolute samples across seeks and retains tactical picking and HUD", async () => {
    const runtime = fakeRuntime();
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({
            resolve: (id) =>
                id === "model"
                    ? { front: resource }
                    : id === "other"
                      ? { front: otherResource }
                      : undefined,
        }),
        loadRuntime: async () => runtime,
    });
    await flush();
    const units = [unit(), unit("u:2", "missing", { position: [1, 0], tile: [1, 0] })];
    frame(renderer, units, 0);
    await flush();
    frame(renderer, units, 0);
    const actor = runtime.actors[0];
    assert.ok(actor.object.parent);
    const camera = new THREE.PerspectiveCamera(34, 1.5, 0.1, 100);
    camera.position.set(4, 10, 5);
    camera.lookAt(4, 0, -3);
    camera.updateMatrixWorld(true);
    const foot = actor.object.getWorldPosition(new THREE.Vector3());
    assert.ok(foot.distanceTo(new THREE.Vector3(0, 0.06, 0.2)) < 1e-6);
    const head = renderer.headAnchor(units[0], camera);
    assert.ok(head);
    assert.ok(
        Math.abs(head.distanceTo(foot) - 1.68) < 1e-6,
        "HUD follows the stable Spine model height in camera space",
    );
    const footNdc = foot.clone().project(camera);
    const headNdc = head.clone().project(camera);
    assert.ok(Math.abs(footNdc.x - headNdc.x) < 1e-6, "the HUD does not drift sideways");
    assert.ok(Math.abs(footNdc.z - headNdc.z) < 1e-6, "the HUD uses the foot's perspective scale");
    assert.equal(
        renderer.headAnchor(units[1], camera),
        null,
        "fallback retains its world-height HUD",
    );
    const root = actor.object.parent.parent;
    const baseRing = root.children.find((child) => child.geometry?.type === "RingGeometry");
    assert.ok(baseRing);
    const center = baseRing.getWorldPosition(new THREE.Vector3());
    assert.equal(Math.hypot(center.x, center.z), 0, "the ground marker stays on the tile center");
    assert.equal(baseRing.material.depthWrite, false);
    assert.ok(baseRing.renderOrder < 0, "ground marker renders before the Spine body");
    assert.equal(actor.mirror, true);
    frame(renderer, [unit("u:1", "model", { horizontalFacing: "RIGHT" }), units[1]], 0);
    assert.equal(
        actor.mirror,
        false,
        "actual faceTarget overrides the deployment's horizontal direction",
    );
    assert.equal(renderer.pickUnit(ray()), "u:1");
    assert.equal(renderer.pickUnit(ray(1)), "u:2");
    const clips = [
        sample("attack", 0.3), sample("attack", 0.3), sample("attack", 0),
        sample("skill", 0.25, true), sample("skill", 0.1, false),
    ];
    const times = [0.3, 0.3, 0.4, 1.4, 0.2];
    clips.forEach((clip, i) => {
        frame(renderer, [{ ...units[0], clip, statuses: [{ kind: "STUN" }] }], times[i], [], i === 4 ? 2 : 1);
    });
    assert.deepEqual(actor.log.slice(-clips.length), clips);
    frame(renderer, [{ ...units[0], clip: undefined }], 0.2, [], 2);
    assert.deepEqual(actor.log.at(-1), sample("idle", 0, true));

    frame(renderer, [unit("u:1", "other")], 0.3, [], 3);
    assert.equal(actor.disposed, true, "reused unit IDs must not retain wrong art");
    await flush();
    frame(renderer, [unit("u:1", "other")], 0.3, [], 3);
    const replacement = runtime.actors[1];
    assert.ok(replacement.object.parent);
    assert.ok(
        Math.abs(
            renderer
                .headAnchor(unit("u:1", "other"), camera)
                .distanceTo(replacement.object.getWorldPosition(new THREE.Vector3())) - 0.78,
        ) < 1e-6,
    );
    const departure = unit("u:1", "other", {
        position: [2, 1], present: false, clip: sample("die", 0.15), supported: true,
    });
    frame(renderer, [], 0.4, [departure], 3);
    assert.ok(
        replacement.object.getWorldPosition(new THREE.Vector3())
            .distanceTo(new THREE.Vector3(2, 0.525, -0.8)) < 1e-6,
        "departure preserves the recorded support and artwork offset",
    );
    assert.deepEqual(replacement.log.at(-1), departure.clip);
    assert.ok(replacement.object.parent);
    assert.equal(renderer.pickUnit(ray(2)), null);
    assert.equal(renderer.headAnchor(departure, camera), null);
    frame(renderer, [], 1, [], 3);
    assert.equal(replacement.disposed, true);

    const airborne = { ...departure, layer: "AIR", supported: false, clip: sample("die", 0.4) };
    frame(renderer, [], 0.5, [airborne], 4);
    await flush();
    frame(renderer, [], 0.5, [airborne], 4);
    const ghost = runtime.actors.at(-1);
    assert.deepEqual(ghost.log, [airborne.clip]);
    assert.ok(ghost.object.getWorldPosition(new THREE.Vector3())
        .distanceTo(new THREE.Vector3(2, 1.36, -0.8)) < 1e-6);
    frame(renderer, [], 0.5, [], 5);
    assert.equal(ghost.disposed, true);
    renderer.dispose();
});

test("planned actors sample landings, then idle on UI time and become unpickable ghosts", async t => {
    let now = 1000;
    t.mock.method(performance, "now", () => now);
    const runtime = fakeRuntime();
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => ({ front: resource }) }),
        loadRuntime: () => runtime,
    });
    await flush();
    const battle = unit();
    const plan = unit("plan:model", "model", {
        preview: "PLAN", clip: sample("Start", 0.25), position: [1, 0], tile: [1, 0], draggable: true,
    });
    frame(renderer, [battle, plan], 0);
    await flush();
    frame(renderer, [battle, plan], 0);
    assert.equal(renderer.pickUnit(ray(1)), plan.key);

    const ghost = { ...plan, clip: undefined, preview: "GHOST", position: [2, 0], tile: [2, 0], draggable: false };
    now += 50;
    frame(renderer, [battle, ghost], 0);
    const [fighter, preview] = runtime.actors;
    assert.equal(runtime.actors.length, 2);
    assert.deepEqual(fighter.log, [battle.clip, battle.clip]);
    assert.deepEqual(preview.log, [plan.clip, sample("idle", 0, true)]);
    assert.ok(preview.opacity > 0 && preview.opacity < 1);
    assert.equal(renderer.pickUnit(ray(1)), null);
    assert.equal(renderer.pickUnit(ray(2)), null);

    now += 25;
    frame(renderer, [battle, { ...plan, clip: undefined }], 1);
    assert.deepEqual(preview.log.at(-1), sample("idle", 0.025, true));
    assert.equal(preview.opacity, 1);
    assert.equal(renderer.pickUnit(ray(1)), plan.key);
    renderer.dispose();
});

test("Spine shadows follow the surface and actor opacity and retire with the body", async (t) => {
    const image = { width: 507, height: 162 };
    t.mock.method(THREE.ImageLoader.prototype, "loadAsync", async () => image);
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadRuntime: fakeRuntime,
        loadResources: async () => ({
            shadowUrl: "shadow.png",
            resolve: id => id === "model" ? { front: resource } : undefined,
        }),
    });
    await renderer.preload([{ definitionId: "model" }]);
    const units = [
        unit("air", "model", { layer: "AIR", role: "ENEMY", position: [2, 3] }),
        unit("preview", "model", { preview: "GHOST", supported: true }),
        unit("fallback", "missing"),
    ];
    const shadows = () => renderer.group.children.filter(child => child.material?.map?.image === image);
    renderer.sync(units, () => 0.42, 0);
    await flush();
    renderer.sync(units, () => 0.42, 0);
    assert.equal(shadows().length, 2);
    const [air, preview] = shadows();
    assert.deepEqual(air.position.toArray(), [2, 0.432, -2.8]);
    assert.equal(preview.position.y, 0.42 + 0.465 + 0.012);
    assert.ok(preview.material.opacity < air.material.opacity);
    frame(renderer, []);
    assert.equal(shadows().length, 0);
    renderer.dispose();
});
