import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { createServer } from "vite";
import { assertSpineVisualGeometry } from "./spine-visual-assertions.mjs";

const webRoot = path.resolve(import.meta.dirname, "..");

test("optional Pixi runtime shares a bounded atlas, owns model resources, and rejects malformed loads", async () => {
    const server = await createServer({
        root: webRoot,
        configFile: false,
        ssr: { external: ["three"] },
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "custom",
        logLevel: "error",
    });
    const globals = new Map(
        ["PIXI", "document", "Image", "fetch"].map((name) => [
            name,
            Object.getOwnPropertyDescriptor(globalThis, name),
        ]),
    );
    const install = (name, value) =>
        Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    const root = "https://spine.invalid/";
    const urls = { pixi: root + "pixi.js", spine: root + "spine.js" };
    const model = {
        skeleton: root + "model.json",
        atlas: root + "model.atlas",
        textures: [root + "page.png"],
        premultipliedAlpha: true,
        animations: { idle: "idle", attack: "attack" },
        bounds: { x: -750, y: -500, width: 1500, height: 500 },
    };
    const calls = {
        scripts: [],
        fetch: [],
        pages: [],
        actors: [],
        renderer: [],
        regionsDestroyed: 0,
    };
    class BaseTexture {
        constructor(_image, options) {
            this.options = options;
            this.destroyed = 0;
            calls.pages.push(this);
        }
        destroy() {
            this.destroyed += 1;
        }
    }
    class TextureAtlas {
        constructor(text, load, complete) {
            this.pages = [];
            this.regions = [];
            load(text.trim(), (page) => {
                if (!page) {
                    complete(null);
                    return;
                }
                this.pages.push(page);
                this.regions.push({
                    texture: {
                        destroy(destroyBase) {
                            assert.equal(destroyBase, false);
                            calls.regionsDestroyed += 1;
                        },
                    },
                });
                complete(this);
            });
        }
    }
    class Spine {
        constructor(data) {
            this.data = data;
            this.visible = true;
            this.position = {
                set: (x, y) => {
                    this.pos = [x, y];
                },
            };
            this.scale = {
                set: (scale) => {
                    this.factor = scale;
                },
            };
            this.state = {
                setAnimation: (_track, name, loop) => {
                    this.animation = { name, loop, timeScale: 1, trackTime: 0 };
                    return this.animation;
                },
            };
            calls.actors.push(this);
        }
        update(delta) {
            this.lastDelta = delta;
        }
        getLocalBounds() {
            if (this.data.small) {
                return { x: -60, y: -165, width: 125, height: 165 };
            }
            return this.animation?.name === "attack"
                ? { x: -750, y: -500, width: 1500, height: 500 }
                : { x: -100, y: -500, width: 200, height: 500 };
        }
        destroy(options) {
            assert.deepEqual(options, { children: true, texture: false, baseTexture: false });
            this.destroyed = true;
        }
    }
    class Container {
        children = [];
        addChild(actor) {
            this.children.push(actor);
        }
        removeChild(actor) {
            this.children = this.children.filter((next) => next !== actor);
        }
        destroy() {
            assert.equal(this.children.length, 0);
        }
    }
    class Renderer {
        constructor(options) {
            this.options = options;
            this.frames = 0;
            calls.renderer.push(this);
        }
        render(_container, options) {
            assert.equal(options.clear, true);
            this.frames += 1;
        }
        destroy(removeView) {
            assert.equal(removeView, true);
            this.destroyed = true;
        }
    }
    const pixi = {
        VERSION: "7.4.2",
        Container,
        Renderer,
        BaseTexture,
        ALPHA_MODES: { PMA: 2, UNPACK: 1 },
        Assets: {
            loader: {
                parsers: [
                    {
                        testParse: (_payload, request) =>
                            request.src.endsWith(".json") || request.src.endsWith(".skel"),
                        parse: (_payload, request) => {
                            assert.equal(request.data.spineAtlas.pages.length, 1);
                            return {
                                spineData: {
                                    version: "3.8.99",
                                    small: request.src.endsWith("small.json"),
                                    animations: [
                                        { name: "idle", duration: 1 },
                                        { name: "attack", duration: 0.5 },
                                    ],
                                },
                            };
                        },
                    },
                ],
            },
        },
    };
    install("PIXI", undefined);
    install("document", {
        baseURI: root,
        createElement(tag) {
            return tag === "canvas" ? {} : { remove() {} };
        },
        head: {
            append(script) {
                calls.scripts.push(script.src);
                if (script.src === urls.pixi) {
                    install("PIXI", pixi);
                } else {
                    assert.equal(script.src, urls.spine);
                    pixi.spine = { Spine, TextureAtlas };
                }
                queueMicrotask(() => script.onload());
            },
        },
    });
    install(
        "Image",
        class {
            async decode() {}
        },
    );
    const header = Uint8Array.from([0, 7, ...new TextEncoder().encode("3.8.99")]);
    install("fetch", async (url, { signal } = {}) => {
        calls.fetch.push(url);
        if (url.endsWith("slow.skel")) {
            return await new Promise((_resolve, reject) =>
                signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
            );
        }
        if (url.endsWith(".json")) {
            return new Response(
                JSON.stringify({
                    skeleton: { spine: url.endsWith("wrong.json") ? "4.1.0" : "3.8.99" },
                    bones: [],
                }),
            );
        }
        if (url.endsWith(".skel")) {
            return new Response(header);
        }
        if (url.endsWith(".atlas")) {
            return new Response(url.endsWith("missing.atlas") ? "not-listed.png" : "page.png");
        }
        return new Response(new Uint8Array([1]));
    });

    let runtime;
    try {
        const { loadPixiSpineRuntime } = await server.ssrLoadModule("/src/spine/pixi-runtime.ts");
        runtime = await loadPixiSpineRuntime(urls);
        assert.deepEqual(calls.scripts, [urls.pixi, urls.spine]);
        const [first, second] = await Promise.all([runtime.create(model), runtime.create(model)]);
        assert.notEqual(first.object, second.object);
        assert.equal(calls.fetch.filter((value) => value === model.skeleton).length, 1);
        assert.equal(calls.pages.length, 1);
        assert.equal(calls.pages[0].options.alphaMode, 2);
        assert.equal(calls.renderer.length, 1);
        assert.equal(calls.renderer[0].options.width, 2048);
        assert.equal(calls.renderer[0].options.height, 2048);
        runtime.render();
        const firstMesh = first.object.children[0];
        const secondMesh = second.object.children[0];
        assert.equal(firstMesh.material.map, secondMesh.material.map);
        assert.notDeepEqual(
            firstMesh.geometry.attributes.uv.array,
            secondMesh.geometry.attributes.uv.array,
        );
        const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
        assertSpineVisualGeometry(firstMesh, BoardCamera);
        const firstUV = firstMesh.geometry.attributes.uv;
        assert.ok(
            (firstUV.getY(2) - firstUV.getY(0)) * 2048 >= 250,
            "tall idle pose uses the higher-resolution cell",
        );
        runtime.render();
        assert.equal(calls.renderer[0].frames, 1, "unchanged poses do not upload the atlas again");
        assert.equal(first.animationDuration("attack"), 0.5);
        assert.equal(first.play("missing", true), false);
        first.play("attack", false, 2, 0.25);
        assert.deepEqual(calls.actors[0].animation, {
            name: "attack",
            loop: false,
            timeScale: 2,
            trackTime: 0.25,
        });
        first.advance(0.1);
        runtime.render();
        const positions = firstMesh.geometry.attributes.position;
        assert.ok(positions.getX(1) - positions.getX(0) > 3, "wide poses retain their world scale");
        assert.ok(Math.abs(positions.getY(0) - positions.getY(2) - 500 / 320) < 1e-5);
        assertSpineVisualGeometry(firstMesh, BoardCamera);
        first.setFacing(true);
        first.setOpacity(0.42);
        assert.equal(firstMesh.scale.x, -1);
        assert.equal(firstMesh.material.opacity, 0.42);
        first.dispose();
        assert.equal(calls.pages[0].destroyed, 0, "another actor still uses the texture");
        second.dispose();
        assert.equal(calls.pages[0].destroyed, 1);
        assert.equal(calls.regionsDestroyed, 1);

        const small = await runtime.create({ ...model, skeleton: root + "small.json" });
        runtime.render();
        assert.ok(
            Math.abs(small.headHeight / first.headHeight - 165 / 500) < 1e-5,
            "authored small devices are not enlarged to operator height",
        );
        small.dispose();

        const scaled = await runtime.create({ ...model, modelScale: 0.5, modelScaleY: 1.25 });
        runtime.render();
        const scaledPositions = scaled.object.children[0].geometry.attributes.position;
        assert.ok(
            Math.abs(scaledPositions.getX(1) - scaledPositions.getX(0) - (200 / 320) * 0.5) < 1e-5,
        );
        assert.ok(
            Math.abs(scaledPositions.getY(0) - scaledPositions.getY(2) - (500 / 320) * 0.5 * 1.25) <
                1e-5,
        );
        assert.ok(Math.abs(scaled.headHeight - (500 / 320) * 0.5 * 1.25) < 1e-5);
        scaled.dispose();
        const invalidScale = await runtime.create({ ...model, modelScale: NaN, modelScaleY: 0 });
        runtime.render();
        assert.ok(Math.abs(invalidScale.headHeight - 500 / 320) < 1e-5);
        invalidScale.dispose();

        await assert.rejects(runtime.create({ ...model, skeleton: root + "wrong.json" }), /3\.8/);
        await assert.rejects(
            runtime.create({ ...model, atlas: root + "missing.atlas" }),
            /Missing page/,
        );
        assert.equal(calls.pages.at(-1).destroyed, 1, "failed atlas load frees its page");
        const binary = { ...model, skeleton: root + "model.skel" };
        const many = await Promise.all(Array.from({ length: 64 }, () => runtime.create(binary)));
        await assert.rejects(runtime.create(binary), /atlas is full/);
        assert.equal(calls.fetch.filter((value) => value === binary.skeleton).length, 1);
        for (const actor of many) actor.dispose();
        const pending = runtime.create({ ...model, skeleton: root + "slow.skel" });
        runtime.dispose();
        await assert.rejects(pending);
        assert.equal(calls.renderer[0].destroyed, true);
    } finally {
        runtime?.dispose();
        for (const [name, descriptor] of globals) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else delete globalThis[name];
        }
        await server.close();
    }
});
