import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSpineResources, SpineUnitRenderer } from "arkbattle-web/spine";

test("external Spine manifest loader resolves complete exact-ID resources relative to a configurable URL and falls back", async () => {
    const model = {
        skeleton: "models/a.skel",
        atlas: "models/a.atlas",
        textures: ["models/a.png"],
        premultipliedAlpha: true,
        animations: {
            idle: "Idle",
            attack: { loop: "Attack", invalid: "ignored" },
            skill: { loop: "Attack", via: "attack" },
            bogus: "ignored",
        },
    };
    const base = "https://example.test/resources/";
    const resources = await loadSpineResources(base, async (url) => {
        assert.equal(url, base + "manifest.json");
        return Response.json({
            units: {
                fixture: { front: model, binding: "../outside.json" },
                scaled: { front: { ...model, modelScale: 0.7, modelScaleY: 1.26 } },
                invalidScale: { front: { ...model, modelScale: 0, modelScaleY: "1.26" } },
                incomplete: { front: { ...model, textures: [] } },
                escaped: { front: { ...model, skeleton: "../a.skel" } },
                unsafe: { front: { ...model, atlas: "https://other.test/a.atlas" } },
            },
            runtime: { pixi: "runtime/pixi.min.js", spine: "runtime/pixi-spine.js" },
        });
    });
    assert.equal(resources.resolve("scaled").front.modelScale, 0.7);
    assert.equal(resources.resolve("scaled").front.modelScaleY, 1.26);
    assert.equal(resources.resolve("invalidScale").front.modelScale, undefined);
    assert.equal(resources.resolve("invalidScale").front.modelScaleY, undefined);
    assert.deepEqual(resources.resolve("fixture"), {
        front: {
            ...model,
            skeleton: base + "models/a.skel",
            atlas: base + "models/a.atlas",
            textures: [base + "models/a.png"],
            animations: {
                idle: "Idle",
                attack: { loop: "Attack" },
                skill: { loop: "Attack", via: "attack" },
            },
        },
    });
    assert.equal("runtime" in resources, false);
    for (const id of ["missing", "Fixture", "incomplete", "escaped", "unsafe"]) {
        assert.equal(resources.resolve(id), undefined);
    }
    const unavailable = await loadSpineResources(
        base,
        async () => new Response(null, { status: 404 }),
    );
    assert.equal(unavailable.resolve("fixture"), undefined);
    const failed = await loadSpineResources(base, async () => {
        throw new Error("offline");
    });
    assert.equal(failed.resolve("fixture"), undefined);
});

async function modelWithBindings(...responses) {
    const front = { skeleton: "a.skel", atlas: "a.atlas", textures: ["a.png"] };
    const units = { op: { front, binding: "bindings/op.json" } };
    const resources = await loadSpineResources("https://example.test/", async url =>
        url.endsWith("manifest.json") ? Response.json({ units }) : responses.shift(),
    );
    return resources.resolve("op");
}

test("failed or malformed bindings leave the model usable and retry until a valid binding is cached", async () => {
    const binding = {
        clips: { Idle: { name: "Idle", loop: true, speed: 1 } },
        poses: { modes: { Default: { idle: "Idle" } } },
        animations: { modes: { Default: { attack: {}, transitions: { Idle: { Idle: null } } } } },
        transitions: {},
    };
    const invalid = [
        { operator: binding, enemy: binding },
        { enemy: { ...binding, transitions: { Idle: "Walk" } } },
        { operator: { ...binding, clips: { Idle: { name: "Idle", loop: true, speed: 0 } } } },
        { operator: { modes: {}, skills: {}, speeds: { Idle: -1 } } },
        { enemy: { modes: [{ name: "Walk", down: { actions: { hit: { variants: [] } } } }] } },
    ];
    const model = await modelWithBindings(
        new Response(null, { status: 503 }),
        ...invalid.map(value => Response.json(value)),
        Response.json({ operator: binding }),
    );
    assert.equal(await model.loadBinding(), undefined);
    for (const value of invalid) {
        assert.equal(await model.loadBinding(), undefined, JSON.stringify(value));
    }
    assert.equal(model.front.skeleton, "https://example.test/a.skel");
    const pending = model.loadBinding();
    assert.equal(model.loadBinding(), pending);
    assert.deepEqual(await pending, binding);
    assert.equal(await model.loadBinding(), await pending);
    const enemy = await modelWithBindings(Response.json({ enemy: binding }));
    assert.deepEqual(await enemy.loadBinding(), binding);
});

test("legacy operator events stay separate from clip transitions and shared names retain both loop settings", async () => {
    const operator = {
        modes: {
            Default: { idle: "Stand", idleOnce: true, attack: {} },
            Active: { idle: "Loop", down: { idle: "Down" } },
        },
        skills: { s: { base: "Default", mode: "Active", attack: { body: "Loop", endOnRelease: true } } },
        transitions: { Active: "Open" },
        speeds: { Loop: 1.5 },
    };
    const model = await modelWithBindings(Response.json({ operator }));
    const { clips, poses, animations, transitions } = await model.loadBinding();
    assert.deepEqual(poses.skills.s, { base: "Default", active: "Active" });
    assert.equal(poses.modes.Active.down.idle, "Down");
    assert.equal(clips[poses.modes.Default.idle].loop, false);
    assert.deepEqual(animations.modes.Default.attack, {});
    const attack = animations.skills.s.attack;
    assert.deepEqual(Object.keys(attack), ["body"]);
    assert.deepEqual(clips[attack.body], { name: "Loop", loop: false, speed: 1.5 });
    assert.deepEqual(clips[poses.modes.Active.idle], { name: "Loop", loop: true, speed: 1.5 });
    assert.deepEqual(transitions, {});
    assert.equal(clips[animations.events.Active].name, "Open");
});

test("legacy enemies keep their first mode and directional channel actions", async () => {
    const sequence = { begin: "Start", body: "Hold", end: "Stop" };
    const actions = { fire: { channel: true, ...sequence } };
    const enemy = { modes: [{ name: "Fly", up: { actions } }, { name: "Walk", transition: "Land" }] };
    const model = await modelWithBindings(Response.json({ enemy }));
    const { poses, animations, clips } = await model.loadBinding();
    assert.equal(poses.default, "Fly");
    assert.deepEqual(animations.modes.Fly.up.actions.fire, { channel: sequence });
    assert.equal(clips.Hold.loop, true);
    assert.equal(clips.Stop.loop, false);
    assert.equal(animations.modes.Walk.transition, "Land");
});

test("a missing binding uses a cached legacy table per view and selected skill slot", async t => {
    const front = {
        skeleton: "front.skel", atlas: "model.atlas", textures: ["model.png"],
        animations: { idle: "Idle", skills: { 0: "One", 1: "Two" } },
    };
    const back = { ...front, skeleton: "back.skel", animations: { idle: "Back" } };
    const units = { op: { front, back, binding: "bindings/op.json" } };
    let requests = 0;
    const renderer = new SpineUnitRenderer({
        resourceBaseUrl: "https://example.test/",
        loadResources: base => loadSpineResources(base, async url => {
            if (url.endsWith("manifest.json")) return Response.json({ units });
            requests++;
            return new Response(null, { status: 404 });
        }),
        loadRuntime: () => ({
            resolveClips: () => ({ duration: () => 1 }),
            create: async () => assert.fail("metadata cannot require an actor"),
            render() {},
            dispose() {},
        }),
    });
    t.after(() => renderer.dispose());
    await renderer.preload([{ definitionId: "op" }]);
    const binding = (direction, slot) => renderer.resolveAnimation("op", direction, slot).binding;
    const first = binding("RIGHT", 0);
    assert.equal(first, binding("LEFT", 0));
    assert.equal(first.animations.skills.skill.begin, "One");
    assert.equal(binding("LEFT", 1).animations.skills.skill.begin, "Two");
    assert.equal(binding("LEFT", null).animations.skills.skill.begin, undefined);
    assert.equal(binding("UP", 0).poses.modes.Default.idle, "Back");
    assert.equal(requests, 1);
});
