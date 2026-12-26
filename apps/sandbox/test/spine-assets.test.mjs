import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { exportMedia } from "arkbattle-web/build/media";
import { createFxAssetMiddleware } from "../fx-assets-plugin.mjs";
import { put, request } from "./asset-fixture.mjs";
import { test } from "node:test";
import {
    createLocalSpineAssets,
    createSpineAssetMiddleware,
    SPINE_ASSET_PREFIX,
} from "../spine-assets-plugin.mjs";

function model(root, relative, options = {}) {
    const skel = `${relative}/skeleton.skel`;
    const atlas = `${relative}/skeleton.atlas`;
    const textures = [`${relative}/page.png`];
    for (const file of [skel, atlas, ...textures]) {
        put(root, `public/assets/${file}`);
    }
    return {
        skel: `/assets/${skel}`,
        atlas: `/assets/${atlas}`,
        textures: textures.map((file) => `/assets/${file}`),
        ...options,
    };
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
        put(root, "public/assets/spine/partial/a.skel");
        put(root, "runtime/pixi.min.js");
        put(
            root,
            "data/assets.json",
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
        const mudrock = model(root, "spine/op/char_311_mudrok/front");
        const enemy = model(root, "spine/enemy/enemy-fixture");
        const token = model(root, "local/spine/token/token-fixture");
        const external = model(root, "spine/escape");
        // An existing child symlink outside the explicit root is not an eligible model file.
        put(root, "outside.skel");
        rmSync(path.join(root, "public/assets/spine/escape/skeleton.skel"));
        symlinkSync(
            path.join(root, "outside.skel"),
            path.join(root, "public/assets/spine/escape/skeleton.skel"),
        );
        put(root, "public/assets/spine/unlisted.skel");
        put(root, "public/assets/char/avatar/avatar.png");
        put(root, "public/assets/ui/battleUi/skill_ready.png");
        put(root, "public/assets/bond/yanShip.png");
        put(root, "public/assets/item/trap_1041_acarm041.png");
        put(root, "public/assets/ui/shopPanel/refresh_icon.png");
        put(root, "runtime/pixi.min.js");
        put(root, "runtime/pixi-spine.js");
        put(root, "runtime/unlisted.js");
        put(
            root,
            "data/assets.json",
            JSON.stringify({
                bonds: { yanShip: "/assets/bond/yanShip.png" },
                items: { trap_1041_acarm041: "/assets/item/trap_1041_acarm041.png" },
                ui: {
                    "battleUi/skill_ready": "/assets/ui/battleUi/skill_ready.png",
                    "shopPanel/refresh_icon": "/assets/ui/shopPanel/refresh_icon.png",
                    "shopCard/wrong": "/assets/ui/shopPanel/refresh_icon.png",
                    "shopPanel/escape": "/assets/ui/shopPanel/../battleUi/skill_ready.png",
                },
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
            "data/local-assets.json",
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
            "data/enemies.json",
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
        const images = JSON.parse(artwork.body);
        assert.deepEqual(images.bond, { yanShip: "bond/yanShip.png" });
        assert.deepEqual(images.item, { trap_1041_acarm041: "item/trap_1041_acarm041.png" });
        assert.deepEqual(images.shop, { "shopPanel/refresh_icon": "ui/shopPanel/refresh_icon.png" });
        assert.deepEqual(images.avatar, { char_311_mudrok: "char/avatar/avatar.png" });
        const icon = await request(middleware, SPINE_ASSET_PREFIX + images.skillReady);
        assert.equal(icon.headers["Content-Type"], "image/png");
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
            "data/assets.json",
            "data/local-assets.json",
            "data/enemies.json",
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
            "data/assets.json",
            JSON.stringify({ enemies: { "enemy-fixture": { spine: enemy } } }),
        );
        assert.equal(
            createLocalSpineAssets(root).manifest.units["enemy-fixture"].front.modelScale,
            undefined,
        );
        put(root, "data/enemies.json", JSON.stringify({ "enemy-fixture-other": { modelScale: 2 } }));
        assert.equal(
            createLocalSpineAssets(root).manifest.units["enemy-fixture"].front.modelScale,
            undefined,
        );
        put(
            root,
            "data/enemies.json",
            JSON.stringify({ "enemy-fixture": { modelScale: -2, modelScaleY: "1.2" } }),
        );
        const front = createLocalSpineAssets(root).manifest.units["enemy-fixture"].front;
        assert.equal(front.modelScale, undefined);
        assert.equal(front.modelScaleY, undefined);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("FX v3 mounts use face-specific root offsets and only declared projectile overrides", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "ark-spine-fixture-"));
    try {
        const front = model(root, "spine/op/front");
        const back = model(root, "spine/op/back");
        put(
            root,
            "data/assets.json",
            JSON.stringify({
                chars: { op: { spine: { front, back } } },
                enemies: { enemy: { spine: front } },
                tokens: { token: { spine: front } },
            }),
        );
        const modes = [
            { projectileKey: "basic", mount: "MUZZLE" },
            { projectileKey: "missing", mount: "SPECIAL_1" },
            { projectileKey: "single", mount: "SPECIAL_0" },
            {
                projectileKey: "burst",
                mount: "MUZZLE",
                mountGroup: { loop: "RANDOM", mounts: ["SPECIAL_0", "SPECIAL_1", "GROUND"] },
            },
        ].map((attack) => ({ attack }));
        put(
            root,
            "public/assets/local/fx/index.json",
            JSON.stringify({
                version: 3,
                units: { op: { skin: "alt", modes }, enemy: { skin: "missing" } },
                skins: {
                    alt: {
                        points: {
                            MuzzlePoint: {
                                front: { pos: [1, 2, -3], bone: "F" },
                                all: { pos: [-4, 5, 6] },
                            },
                            Hit: { back: { pos: [7, -8, 9] } },
                            HeadPoint: { all: { pos: [0, 0, -2], bone: "Head" } },
                            SpecialPoint_23: { all: { pos: [4, -1, 2] } },
                            SpecialPoint_24: { all: { pos: [5, 6, 7] } },
                            SpecialPoint0: { front: { pos: [3, 2, 1] } },
                            Special1: { all: { pos: [1, null, 2] } },
                        },
                    },
                    enemy: { points: { hitPoint: { all: { pos: [0, 1, 0] } } } },
                },
            }),
        );
        const { op, enemy, token } = createLocalSpineAssets(root).manifest.units;
        const special = { offset: [3, -1, -2] };
        assert.deepEqual(op.front.mounts, {
            muzzle: { offset: [1, 3, -2], bone: "F" },
            hit: { offset: [7, -9, 8] },
            named: {
                HEAD: { offset: [0, 2, 0], bone: "Head" },
                SPECIAL_0: special,
                SPECIAL_23: { offset: [4, -2, 1] },
            },
            projectiles: {
                single: { points: [special] },
                burst: { points: [special, { offset: [0, 0, 0] }], random: true },
            },
        });
        assert.deepEqual(op.back.mounts, {
            ...op.front.mounts,
            muzzle: { offset: [-4, -6, -5] },
        });
        assert.deepEqual(enemy.front.mounts, { hit: { offset: [0, 0, -1] } });
        assert.equal("mounts" in token.front, false);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("static media serves the same manifests and URL paths as the sandbox", async (t) => {
    const root = mkdtempSync(path.join(os.tmpdir(), "ark-media-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const output = path.join(root, "site");
    const bindings = path.join(root, "bindings");
    const operator = { modes: { Default: { idle: "Idle" } }, skills: {} };
    const enemy = { modes: [{ name: "Default", move: "Move" }] };
    put(
        bindings,
        "spine-bindings/operators.json",
        JSON.stringify({ a: operator, b: operator, "../escape": operator }),
    );
    put(bindings, "spine-bindings/enemies.json", JSON.stringify({ enemy_a: enemy }));
    const bodies = { token_a: "body", token_missing: "missing" };
    put(bindings, "fx-bindings/unit-bodies.json", JSON.stringify(bodies));
    const front = model(root, "spine/测试 #1%20");
    put(root, "public/assets/char/avatar/a.png", "avatar");
    put(root, "public/assets/unlisted.png");
    symlinkSync(path.join(root, "public/assets/unlisted.png"), path.join(root, "public/assets/char/avatar/b.png"));
    put(
        root,
        "data/assets.json",
        JSON.stringify({
            chars: {
                a: { spine: { front, back: front }, avatar: "/assets/char/avatar/a.png" },
                b: { avatar: "/assets/char/avatar/b.png" },
                unbound: { spine: { front } },
                "../escape": { spine: { front } },
            },
            enemies: { enemy_a: { spine: front } },
        }),
    );
    const fx = path.join(root, "public/assets/local/fx");
    put(
        fx,
        "index.json",
        JSON.stringify({
            generic: { hit: { phys: "hit" } },
            prefabs: {
                hit: { file: "prefabs/hit.json" },
                body: { file: "prefabs/body.json" },
                unused: { file: "prefabs/unused.json" },
            },
        }),
    );
    put(fx, "prefabs/hit.json", "{}");
    put(fx, "prefabs/body.json", "{}");
    put(fx, "prefabs/unused.json");

    const board = "scene/act3autochess_m01";
    const theme = "themes/ac_n_initial";
    function local(relative) {
        put(root, "public/assets/local/" + relative);
        return { path: "/assets/local/" + relative };
    }
    local(theme + "/background.webp");
    const groups = {
        [board]: {
            bin: local(board + "/scene.bin"),
            scene: local(board + "/scene.json"),
            escape: { path: `/assets/local/${board}/../../${theme}/background.webp` },
        },
        "map/fx": { mesh: local("map/fx/start.obj") },
        [theme]: {
            icon: local(theme + "/sprites/ready_icon.webp"),
        },
    };
    put(root, "data/local-assets.json", JSON.stringify({ groups }));

    await exportMedia(root, output, bindings);
    const read = (url) => readFileSync(path.join(output, decodeURIComponent(url)), "utf8");
    const spine = createSpineAssetMiddleware(root, bindings);
    const effects = createFxAssetMiddleware(root, bindings);
    for (const [middleware, url] of [
        [spine, "/__arkbattle-spine/manifest.json"],
        [spine, "/__arkbattle-spine/artwork.json"],
        [effects, "/__arkbattle-fx/manifest.json"],
    ]) {
        assert.equal(read(url), (await request(middleware, url)).body);
    }

    const { units } = JSON.parse(read("/__arkbattle-spine/manifest.json"));
    for (const [id, document] of [
        ["a", { operator }],
        ["enemy_a", { enemy }],
    ]) {
        assert.equal(units[id].binding, `bindings/${id}.json`);
        const url = SPINE_ASSET_PREFIX + units[id].binding;
        assert.equal(read(url), (await request(spine, url)).body);
        assert.deepEqual(JSON.parse(read(url)), document);
    }
    assert.deepEqual(units.a.back, units.a.front);
    assert.deepEqual(units.unbound, { front: units.a.front });
    assert.equal(units["../escape"].binding, undefined);
    assert.equal((await request(spine, SPINE_ASSET_PREFIX + "bindings/b.json")).status, 404);
    assert.deepEqual(readdirSync(path.join(output, "__arkbattle-spine/bindings")).sort(), [
        "a.json",
        "enemy_a.json",
    ]);
    assert.deepEqual(JSON.parse(read("/unit-bodies.json")), bodies);
    assert.deepEqual(JSON.parse(read("/__arkbattle-fx/manifest.json")).unitEffects, {
        token_a: ["body"],
    });
    const view = units.a.front;
    for (const file of [view.skeleton, view.atlas, ...view.textures]) {
        assert.equal(read("/__arkbattle-spine/" + file), "fixture");
    }
    const artwork = JSON.parse(read("/__arkbattle-spine/artwork.json"));
    const scene = {
        bin: `local/${board}/scene.bin`,
        scene: `local/${board}/scene.json`,
    };
    assert.deepEqual(artwork.scenes, {
        [board]: scene,
        "map/fx": { mesh: "local/map/fx/start.obj" },
    });
    assert.deepEqual(artwork.theme, {
        ready_icon: `local/${theme}/sprites/ready_icon.webp`,
    });
    for (const [relative, mime] of [
        [scene.bin, "application/octet-stream"],
        [scene.scene, "application/json; charset=utf-8"],
        [artwork.scenes["map/fx"].mesh, "model/obj"],
        [artwork.theme.ready_icon, "image/webp"],
    ]) {
        const url = SPINE_ASSET_PREFIX + relative;
        assert.equal(read(url), "fixture");
        assert.equal((await request(spine, url)).headers["Content-Type"], mime);
    }
    assert.deepEqual(artwork.avatar, { a: "char/avatar/a.png" });
    assert.equal(read("/__arkbattle-spine/" + artwork.avatar.a), "avatar");
    assert.deepEqual(readdirSync(path.join(output, "__arkbattle-spine/char/avatar")), ["a.png"]);
    assert.deepEqual(readdirSync(path.join(output, "__arkbattle-fx/prefabs")).sort(), [
        "body.json",
        "hit.json",
    ]);
    assert.equal(read("/__arkbattle-fx/prefabs/hit.json"), "{}");
    await assert.rejects(exportMedia(root, output), { code: "EEXIST" });
});
