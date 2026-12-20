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
        async create(model) {
            if (model.skeleton === "bad.skel") {
                throw new Error("missing model");
            }
            const actor = {
                model,
                object: new THREE.Group(),
                headHeight: model.skeleton === "other.skel" ? 0.7 : 1.6,
                log: [],
                elapsed: 0,
                disposed: false,
                animationDuration: (name) =>
                    ["idle", "attack", "deploy", "die", "move", "stun", "skill", "begin"].includes(name)
                        ? 0.5
                        : undefined,
                play(name, loop, scale) {
                    this.log.push([name, loop, scale]);
                    return true;
                },
                advance(seconds) {
                    this.elapsed += seconds;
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
        ...overrides,
    };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
const surface = () => 0;
function frame(renderer, units, timeSeconds, cues = [], revision = 1) {
    renderer.setFrame({
        timeSeconds,
        revision,
        units: units.map((u) => ({
            unitKey: u.key,
            attackIntervalSeconds: 0.25,
            skillSlot: 0,
            moving: false,
        })),
        cues: cues.map((cue) => ({ unitKey: "u:1", timeSeconds, ...cue })),
    });
    renderer.sync(units, surface, 1 / 60);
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

test("the first attack waits for its unit binding shared with preload and both views", async t => {
    const runtime = fakeRuntime();
    const pending = Promise.withResolvers();
    const requests = [];
    const resources = await loadSpineResources("https://example.test/", async url => {
        if (url.endsWith("/manifest.json")) {
            return Response.json({ units: {
                model: { front: resource, back: otherResource, binding: "bindings/model.json" },
                bench: { front: resource, binding: "bindings/bench.json" },
            } });
        }
        requests.push(url);
        return pending.promise;
    });
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused", loadResources: async () => resources, loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    const preload = renderer.preload([{ definitionId: "model" }]);
    await flush();
    assert.deepEqual(requests, ["https://example.test/bindings/model.json"]);
    const units = [unit()];
    frame(renderer, units, 0, [{ type: "ATTACK_STARTED", actionId: "cast" }]);
    await flush();
    frame(renderer, units, 0.1);
    assert.equal(runtime.actors.flatMap(actor => actor.log).length, 0);
    pending.resolve(Response.json({ enemy: { modes: [
        { name: "Default", idle: "idle", actions: { cast: { body: "skill" } } },
    ] } }));
    await preload;
    await flush();
    frame(renderer, units, 0.2);
    assert.equal(runtime.actors[0].log.at(-1)[0], "skill");
    frame(renderer, [unit("u:1", "model", { deployDirection: "UP" })], 0.3);
    await flush();
    assert.equal(requests.length, 1);
});

test("optional Spine renderer retains tactical picking with missing art or failed model", async () => {
    const emptyRuntime = fakeRuntime();
    const fallback = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => undefined }),
        loadRuntime: () => emptyRuntime,
    });
    await fallback.preload(["model"]);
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

test("a volley samples the strike together, delayed shots follow the pose and missing bones use mirrored offsets", async t => {
    const runtime = fakeRuntime();
    const mounts = {
        muzzle: { bone: "Muzzle", offset: [1, 0, 0] },
        hit: { bone: "absent", offset: [0.5, 0.25, -0.5] },
        projectiles: { special: { points: [{ offset: [0, 1, 0] }, { offset: [0, 2, 0] }] } },
    };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "https://example.test/",
        loadResources: base => loadSpineResources(base, async () =>
            Response.json({ units: { model: { front: { ...resource, mounts } } } })),
        loadRuntime: () => runtime,
    });
    t.after(() => renderer.dispose());
    await flush();
    const source = unit();
    const launch = (key, kind = "normal") => renderer.launchAnchor(source, { key, kind, launchTimeSeconds: key === "c" ? 1.2 : 1.1 }, 0).toArray();
    frame(renderer, [source], 0);
    await flush();
    runtime.actors[0].bonePosition = (bone, pose) =>
        bone === "Muzzle" ? new THREE.Vector3(pose === "strike" ? -2 : -3, 1, 0) : null;
    frame(renderer, [source], 1.2, [{ type: "ATTACK_STARTED", timeSeconds: 1 }]);
    assert.deepEqual([launch("a"), launch("b")], [[-2, 1, 0], [-2, 1, 0]]);
    assert.deepEqual(launch("c"), [-3, 1, 0]);
    assert.deepEqual(launch("d", "special"), [0, 1, 0]);
    const stunned = { ...source, statuses: [{ kind: "STUN" }] };
    frame(renderer, [stunned], 1.8);
    frame(renderer, [stunned], 2, [{ type: "ATTACK_STARTED", timeSeconds: 1.9 }]);
    assert.equal(runtime.actors[0].log.at(-1)[0], "stun");
    assert.deepEqual(launch("e", "special"), [0, 2, 0]);
    assert.deepEqual(renderer.hitAnchor(source, 1).toArray(), [-0.5, 1.25, -0.5]);
});

test("Spine uses ordered cues, simulation time, fallback shell and timeline reset", async () => {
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
    frame(renderer, units, 0, [{ type: "DEPLOYED" }]);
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
    assert.deepEqual(
        actor.log.at(-1),
        ["deploy", false, 1],
        "async model creation retains the deployment cue",
    );

    frame(renderer, [{ ...units[0], statuses: [{ kind: "STUN" }] }, units[1]], 0.05);
    assert.equal(actor.log.at(-1)[0], "stun");
    frame(renderer, units, 0.1, [{ type: "ATTACK_STARTED" }]);
    assert.equal(actor.log.filter(([name]) => name === "attack").length, 1);
    assert.deepEqual(actor.log.at(-1), ["attack", false, 2]);
    const elapsed = actor.elapsed;
    frame(renderer, units, 0.1);
    assert.equal(actor.elapsed, elapsed, "paused time may not advance the animation");
    frame(renderer, units, 0.36);
    assert.equal(actor.log.at(-1)[0], "idle");
    frame(renderer, units, 0.4, [{ type: "SKILL_ACTIVATED" }, { type: "SKILL_ENDED" }]);
    assert.equal(actor.log.at(-1)[0], "skill", "instant skill remains visible");
    frame(renderer, units, 0.2, [], 2);
    assert.equal(actor.log.at(-1)[0], "idle", "seek clears transient animation");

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
    const removal = {
        type: "REMOVED",
        death: true,
        definitionId: "other",
        position: [2, 1],
        layer: "GROUND",
    };
    frame(renderer, [], 0.4, [removal], 3);
    assert.ok(
        replacement.object
            .getWorldPosition(new THREE.Vector3())
            .distanceTo(new THREE.Vector3(2, 0.06, -0.8)) < 1e-6,
        "a move followed by death uses the removal point and keeps the artwork offset",
    );
    assert.equal(replacement.log.at(-1)[0], "die");
    assert.ok(
        replacement.object.parent,
        "death ghost remains rendered after removing the tactical shell",
    );
    assert.equal(renderer.pickUnit(ray()), null, "death ghost cannot be picked");
    frame(renderer, [], 1, [], 3);
    assert.equal(replacement.disposed, true);

    const branch = [unit(), unit("u:2", "other")];
    frame(renderer, branch, 0.2, [], 4);
    await flush();
    frame(renderer, branch, 0.2, [], 4);
    const [departingActor, stale] = runtime.actors.slice(-2);
    frame(
        renderer,
        [],
        0.5,
        [
            { type: "ATTACK_STARTED", timeSeconds: 0.25 },
            { ...removal, definitionId: "model", layer: "AIR", timeSeconds: 0.3 },
            { ...removal, unitKey: "u:2", definitionId: "model", timeSeconds: 0.3 },
        ],
        5,
    );
    assert.deepEqual(
        departingActor.log.slice(-2).map(([name]) => name),
        ["attack", "die"],
        "a fork replays ordered cues before discarding the starting model",
    );
    assert.ok(
        departingActor.object
            .getWorldPosition(new THREE.Vector3())
            .distanceTo(new THREE.Vector3(2, 1.36, -0.8)) < 1e-6,
    );
    assert.equal(stale.disposed, true);
    assert.equal(
        stale.log.some(([name]) => name === "die"),
        false,
        "wrong branch model",
    );
    frame(renderer, [], 0.81, [], 5);
    assert.equal(departingActor.disposed, true, "the ghost ages from its cue within the batch");
    renderer.dispose();
});

test("Spine startup plays Begin once, survives unrelated cancellation, and reconstructs on seek", async () => {
    const runtime = fakeRuntime();
    const model = {
        ...resource,
        animations: { ...resource.animations, skills: { 0: { begin: "begin", loop: "skill" } } },
    };
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => ({ front: model }) }),
        loadRuntime: () => runtime,
    });
    const skill = { sp: null, startup: false, activation: null, canActivate: true, trigger: "MANUAL" };
    const idle = [unit("u:1", "model", { skill })];
    const opening = [unit("u:1", "model", { skill: { ...skill, startup: true, canActivate: false } })];
    const active = [unit("u:1", "model", {
        skill: { ...skill, activation: { type: "INFINITE" }, canActivate: false },
    })];
    await flush();
    frame(renderer, idle, 0);
    await flush();
    frame(renderer, idle, 0);
    const actor = runtime.actors[0];
    frame(renderer, idle, 0.1, [{ type: "ATTACK_STARTED" }]);
    frame(renderer, opening, 0.2, [{ type: "SKILL_STARTUP_STARTED" }, { type: "ACTION_CANCELLED" }]);
    assert.equal(actor.log.at(-1)[0], "begin");
    frame(renderer, opening, 0.4, [{ type: "ACTION_CANCELLED" }]);
    assert.equal(actor.log.at(-1)[0], "begin");
    frame(renderer, active, 0.8, [{ type: "SKILL_ACTIVATED" }, { type: "SKILL_STARTUP_ENDED" }]);
    assert.deepEqual(actor.log.at(-1), ["skill", true, 1]);
    assert.equal(actor.log.filter(([name]) => name === "begin").length, 1);

    frame(renderer, opening, 0.3, [], 2);
    assert.equal(actor.log.at(-1)[0], "begin", "seek into startup restores Begin");
    frame(renderer, idle, 0.4, [{ type: "SKILL_STARTUP_ENDED" }], 2);
    assert.equal(actor.log.at(-1)[0], "idle", "cancelled startup returns to ordinary idle");
    renderer.dispose();
});

test("planned actors idle while paused and become unpickable ghosts without advancing battle", async () => {
    const runtime = fakeRuntime();
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "unused",
        loadResources: async () => ({ resolve: () => ({ front: resource }) }),
        loadRuntime: () => runtime,
    });
    await flush();
    const battle = unit();
    const plan = unit("plan:model", "model", {
        preview: "PLAN", position: [1, 0], tile: [1, 0], draggable: true,
    });
    frame(renderer, [battle, plan], 0);
    await flush();
    frame(renderer, [battle, plan], 0);
    assert.equal(renderer.pickUnit(ray(1)), plan.key);

    const ghost = { ...plan, preview: "GHOST", position: [2, 0], tile: [2, 0], draggable: false };
    frame(renderer, [battle, ghost], 0);
    const [fighter, preview] = runtime.actors;
    assert.equal(runtime.actors.length, 2);
    assert.equal(fighter.elapsed, 0);
    assert.equal(preview.elapsed, 2 / 60);
    assert.deepEqual(preview.log.map(([name]) => name), ["idle"]);
    assert.ok(preview.opacity > 0 && preview.opacity < 1);
    assert.equal(renderer.pickUnit(ray(1)), null);
    assert.equal(renderer.pickUnit(ray(2)), null);

    frame(renderer, [battle, plan], 1);
    assert.equal(preview.elapsed, 3 / 60);
    assert.equal(preview.opacity, 1);
    assert.equal(renderer.pickUnit(ray(1)), plan.key);
    renderer.dispose();
});
