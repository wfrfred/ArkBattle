import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSpineResources } from "arkbattle-web/spine";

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

test("a failed binding leaves the model usable and can be retried on the next deployment", async () => {
    const front = { skeleton: "a.skel", atlas: "a.atlas", textures: ["a.png"] };
    const binding = { operator: { modes: { Default: { idle: "Idle" } }, skills: {} } };
    const responses = [
        Response.json({ units: { op: { front, binding: "bindings/op.json" } } }),
        new Response(null, { status: 503 }),
        Response.json(binding),
    ];
    const resources = await loadSpineResources("https://example.test/", async () => responses.shift());
    const model = resources.resolve("op");
    assert.equal(await model.loadBinding(), undefined);
    assert.equal(model.front.skeleton, "https://example.test/a.skel");
    assert.deepEqual(await model.loadBinding(), binding);
});
