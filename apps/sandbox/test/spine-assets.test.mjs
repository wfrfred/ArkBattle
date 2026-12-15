import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import {
    createLocalSpineAssets,
    createSpineAssetMiddleware,
    SPINE_ASSET_PREFIX,
} from "../spine-assets-plugin.mjs";

function put(root, relative, text = "fixture") {
    const file = path.join(root, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
}

function model(root, relative, options = {}) {
    const skel = `${relative}/skeleton.skel`;
    const atlas = `${relative}/skeleton.atlas`;
    const textures = [`${relative}/page.png`];
    for (const file of [skel, atlas, ...textures]) {
        put(root, `assets/${file}`);
    }
    return {
        skel: `/assets/${skel}`,
        atlas: `/assets/${atlas}`,
        textures: textures.map((file) => `/assets/${file}`),
        ...options,
    };
}

function request(middleware, url, method = "GET") {
    return new Promise((resolve, reject) => {
        const response = new PassThrough();
        const chunks = [];
        const headers = {};
        response.statusCode = 200;
        response.setHeader = (name, value) => {
            headers[name] = value;
        };
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () =>
            resolve({
                status: response.statusCode,
                headers,
                body: Buffer.concat(chunks).toString("utf8"),
            }),
        );
        middleware({ url, method }, response, () => resolve({ next: true }));
    });
}

test("missing and partial local Spine resources leave the optional manifest unavailable or empty", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "ark-spine-fixture-"));
    try {
        assert.equal(createLocalSpineAssets(root), undefined);
        assert.equal(
            (await request(createSpineAssetMiddleware(root), `${SPINE_ASSET_PREFIX}manifest.json`))
                .status,
            404,
        );
        put(root, "assets/spine/partial/a.skel");
        put(root, "runtime/pixi.min.js");
        put(
            root,
            "manifest.json",
            JSON.stringify({
                chars: {
                    partial: {
                        spine: {
                            front: {
                                skel: "/assets/spine/partial/a.skel",
                                atlas: "/assets/spine/partial/a.atlas",
                                textures: ["/assets/spine/partial/a.png"],
                            },
                        },
                    },
                },
            }),
        );
        const source = createLocalSpineAssets(root);
        assert.deepEqual(source.manifest, { units: {} });
        assert.equal(source.files.size, 0);
        const middleware = createSpineAssetMiddleware(root);
        assert.equal(
            (await request(middleware, `${SPINE_ASSET_PREFIX}spine/partial/a.skel`)).status,
            404,
        );
        assert.equal(
            (await request(middleware, `${SPINE_ASSET_PREFIX}runtime/pixi.min.js`)).status,
            404,
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("local Spine normalization and serving only include complete manifest-listed models", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "ark-spine-fixture-"));
    try {
        const front = model(root, "spine/op/char-fixture/front", {
            pma: true,
            anims: {
                idle: "Idle",
                attack: { begin: "Windup", loop: "Attack", end: null, via: "ignored" },
                fakeRole: "ignored",
                skills: {
                    0: { loop: "Attack", via: "attack" },
                    1: { begin: "SkillStart", loop: "Skill", idle: "SkillIdle", index: 1 },
                },
            },
            bounds: { x: -4, y: 0, width: 80, height: 100 },
        });
        const back = model(root, "spine/op/char-fixture/back");
        const mudrock = model(root, "spine/op/char_311_mudrok/front", {
            anims: {
                skills: {
                    0: { loop: "Skill_1" },
                    1: { begin: "Skill_2_Begin", loop: "Skill_2_Attack", end: "Skill_2_End" },
                },
            },
        });
        const enemy = model(root, "spine/enemy/enemy-fixture");
        const token = model(root, "local/spine/token/token-fixture");
        const external = model(root, "spine/escape");
        // An existing child symlink outside the explicit root is not an eligible model file.
        put(root, "outside.skel");
        rmSync(path.join(root, "assets/spine/escape/skeleton.skel"));
        symlinkSync(
            path.join(root, "outside.skel"),
            path.join(root, "assets/spine/escape/skeleton.skel"),
        );
        put(root, "assets/spine/unlisted.skel");
        put(root, "assets/char/avatar/avatar.png");
        put(root, "runtime/pixi.min.js");
        put(root, "runtime/pixi-spine.js");
        put(root, "runtime/unlisted.js");
        put(
            root,
            "manifest.json",
            JSON.stringify({
                chars: {
                    "char-fixture": { avatar: "/assets/not-served.png", spine: { front, back } },
                    char_311_mudrok: { avatar: "/assets/char/avatar/avatar.png", spine: { front: mudrock } },
                    "escape-fixture": { spine: { front: external } },
                },
                enemies: { "enemy-fixture": { spine: enemy } },
                tokens: {
                    "token-fixture": {
                        spineLocal: {
                            group: "spine/token/token-fixture",
                            skel: "skeleton.skel",
                            atlas: "skeleton.atlas",
                            textures: ["page.png"],
                            anims: { idle: "Idle" },
                        },
                    },
                },
            }),
        );
        put(
            root,
            "local-assets.json",
            JSON.stringify({
                groups: {
                    "spine/token/token-fixture": {
                        "skeleton.skel": { path: token.skel },
                        "skeleton.atlas": { path: token.atlas },
                        "page.png": { path: token.textures[0] },
                    },
                },
            }),
        );
        put(
            root,
            "enemies.json",
            JSON.stringify({
                "enemy-fixture": { modelScale: 0.7, modelScaleY: 1.26, stats: { maxHp: 1234 } },
                "enemy-fixture-other": { modelScale: 2 },
                "char-fixture": { modelScale: 9 },
                "token-fixture": { modelScale: 8 },
            }),
        );
        const source = createLocalSpineAssets(root);
        assert.deepEqual(Object.keys(source.manifest.units), [
            "char-fixture",
            "char_311_mudrok",
            "enemy-fixture",
            "token-fixture",
        ]);
        const char = source.manifest.units["char-fixture"];
        assert.deepEqual(char.front, {
            skeleton: "spine/op/char-fixture/front/skeleton.skel",
            atlas: "spine/op/char-fixture/front/skeleton.atlas",
            textures: ["spine/op/char-fixture/front/page.png"],
            premultipliedAlpha: true,
            animations: {
                idle: "Idle",
                attack: { begin: "Windup", loop: "Attack" },
                skills: {
                    0: { loop: "Attack", via: "attack" },
                    1: { begin: "SkillStart", loop: "Skill", idle: "SkillIdle" },
                },
            },
            bounds: { x: -4, y: 0, width: 80, height: 100 },
        });
        assert.equal(char.back.skeleton, "spine/op/char-fixture/back/skeleton.skel");
        assert.deepEqual(source.manifest.units.char_311_mudrok.front.animations.skills[1], {
            loop: "Skill_1",
        });
        assert.equal(source.manifest.units.char_311_mudrok.front.animations.skills[2].loop, "Skill_2_Attack");
        assert.equal(source.manifest.units["enemy-fixture"].front.modelScale, 0.7);
        assert.equal(source.manifest.units["enemy-fixture"].front.modelScaleY, 1.26);
        assert.equal(source.manifest.units["enemy-fixture"].front.stats, undefined);
        assert.equal(
            source.manifest.units["token-fixture"].front.skeleton,
            "local/spine/token/token-fixture/skeleton.skel",
        );
        assert.equal(source.manifest.units["token-fixture"].front.modelScale, undefined);
        assert.equal("runtime" in source.manifest, false);
        assert.equal(source.files.size, 15);
        const middleware = createSpineAssetMiddleware(root);
        const manifest = await request(middleware, `${SPINE_ASSET_PREFIX}manifest.json`);
        assert.equal(manifest.status, 200);
        assert.deepEqual(JSON.parse(manifest.body), source.manifest);
        const artwork = await request(middleware, SPINE_ASSET_PREFIX + "artwork.json");
        assert.deepEqual(JSON.parse(artwork.body).avatar, { char_311_mudrok: "char/avatar/avatar.png" });
        const atlas = await request(middleware, SPINE_ASSET_PREFIX + char.front.atlas);
        assert.equal(atlas.status, 200);
        assert.equal(atlas.body, "fixture");
        assert.equal(atlas.headers["Content-Type"], "text/plain; charset=utf-8");
        const skeleton = await request(
            middleware,
            SPINE_ASSET_PREFIX + char.front.skeleton,
            "HEAD",
        );
        assert.equal(skeleton.status, 200);
        assert.equal(skeleton.body, "");
        for (const relative of [
            "spine/unlisted.skel",
            "runtime/pixi.min.js",
            "runtime/pixi-spine.js",
            "runtime/unlisted.js",
            "spine/escape/skeleton.skel",
            "../outside.skel",
            "%2e%2e/outside.skel",
            "local-assets.json",
            "enemies.json",
        ]) {
            assert.equal((await request(middleware, SPINE_ASSET_PREFIX + relative)).status, 404);
        }
        assert.equal(
            (await request(middleware, SPINE_ASSET_PREFIX + char.front.skeleton, "POST")).status,
            405,
        );
        assert.deepEqual(await request(middleware, "/not-spine"), { next: true });
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("local Spine scaling uses exact enemy IDs and ignores missing or malformed authored factors", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "ark-spine-fixture-"));
    try {
        const enemy = model(root, "spine/enemy/enemy-fixture");
        put(
            root,
            "manifest.json",
            JSON.stringify({ enemies: { "enemy-fixture": { spine: enemy } } }),
        );
        assert.equal(
            createLocalSpineAssets(root).manifest.units["enemy-fixture"].front.modelScale,
            undefined,
        );
        put(root, "enemies.json", JSON.stringify({ "enemy-fixture-other": { modelScale: 2 } }));
        assert.equal(
            createLocalSpineAssets(root).manifest.units["enemy-fixture"].front.modelScale,
            undefined,
        );
        put(
            root,
            "enemies.json",
            JSON.stringify({ "enemy-fixture": { modelScale: -2, modelScaleY: "1.2" } }),
        );
        const front = createLocalSpineAssets(root).manifest.units["enemy-fixture"].front;
        assert.equal(front.modelScale, undefined);
        assert.equal(front.modelScaleY, undefined);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
