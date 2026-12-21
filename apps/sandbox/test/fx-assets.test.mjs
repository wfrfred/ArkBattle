import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { exportMedia } from "arkbattle-web/build/media";
import { createFxAssetMiddleware, FX_ASSET_PREFIX } from "../fx-assets-plugin.mjs";
import { put, request } from "./asset-fixture.mjs";

function fixture(t) {
    const root = mkdtempSync(path.join(os.tmpdir(), "ark-fx-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    return { root, fx: path.join(root, "public/assets/local/fx") };
}

const texture = {
    file: "tex/a b.webp",
    wrapU: "repeat",
    wrapV: "clamp",
    filter: "point",
    srgb: false,
};

test("FX serves selected prefabs and original textures with relative URLs", async (t) => {
    const { root, fx } = fixture(t);
    const prefabs = {};
    for (const id of ["grass", "impact", "trail", "sbell2_tile_frozen", "sbell2_tile_defrost", "unused"]) {
        prefabs[id] = { file: `prefabs/${id}.json` };
        put(fx, prefabs[id].file, "{}");
    }
    put(
        fx,
        "index.json",
        JSON.stringify({
            generic: { tile: { duelGrass: "grass" }, hit: { phys: "impact", fire: "unused" } },
            projectiles: {
                arrow: { main: "trail", end: "unused" },
                burst: { main: "impact" },
                empty: { end: "unused" },
            },
            units: {
                char_a: {
                    projectiles: ["arrow", "empty"],
                    skills: {
                        skchr_a_1: {
                            abilities: [{ projectileKey: "arrow", additionalProjectile: "burst" }],
                        },
                        skchr_a_2: { uses: [{ extraProjectileKeys: ["burst"] }] },
                    },
                },
                char_b: {
                    projectiles: ["arrow", "burst"],
                    modes: [
                        { name: "Default", attack: { projectileKey: "arrow" } },
                        { name: "S2", attack: { projectileKey: "burst" } },
                        { name: "S3" },
                    ],
                    skills: { skchr_b_2: { mode: 1 }, skchr_b_3: { mode: 2 } },
                    abilities: [{ modes: ["S3[Down]"], projectiles: ["burst"] }],
                },
                enemy_a: { skills: { fire: { projectiles: ["arrow"] } } },
                enemy_a_2: { skills: { fire: { projectiles: ["burst"] } } },
            },
            skills: { skchr_a_1: { projectiles: ["arrow"] } },
            prefabs,
        }),
    );
    put(
        fx,
        "textures.json",
        JSON.stringify({ textures: { a: { ...texture, half: "tex/half/a.webp" } } }),
    );
    put(fx, texture.file);
    put(fx, "tex/half/a.webp");
    const bindings = path.join(root, "bindings");
    put(bindings, "fx-bindings/unit-bodies.json", JSON.stringify({
        token_10058_sbell2_icetgt: "sbell2_tile_frozen",
        token_missing: "missing",
    }));
    const unbound = await request(createFxAssetMiddleware(root), FX_ASSET_PREFIX + "manifest.json");
    assert.equal(JSON.parse(unbound.body).unitEffects, undefined);
    const middleware = createFxAssetMiddleware(root, bindings);
    const get = (url, method) => request(middleware, FX_ASSET_PREFIX + url, method);
    const response = await get("manifest.json");
    assert.deepEqual(JSON.parse(response.body), {
        tiles: { GRASSLAND: "grass" },
        hits: { PHYSICAL: "impact" },
        projectiles: { arrow: "trail", burst: "impact" },
        unitEffects: { token_10058_sbell2_icetgt: ["sbell2_tile_frozen"] },
        unitProjectiles: { char_a: ["arrow"], char_b: ["arrow"], enemy_a: ["arrow"], enemy_a_2: ["burst"] },
        skillProjectiles: {
            skchr_a_1: ["arrow", "burst"], skchr_a_2: ["burst"],
            skchr_b_2: ["burst"], skchr_b_3: ["burst"],
        },
        prefabs: {
            grass: "prefabs/grass.json",
            impact: "prefabs/impact.json",
            trail: "prefabs/trail.json",
            sbell2_tile_frozen: "prefabs/sbell2_tile_frozen.json",
        },
        textures: { a: { ...texture, file: "tex/a%20b.webp" } },
    });
    const image = await get("tex/a%20b.webp?v=1");
    assert.equal(image.headers["Content-Type"], "image/webp");
    assert.equal(image.body, "fixture");
    const prefab = await get("prefabs/trail.json", "HEAD");
    assert.equal(prefab.headers["Content-Type"], "application/json; charset=utf-8");
    assert.equal(prefab.body, "");
    for (const url of [
        "index.json",
        "artwork.json",
        "prefabs/unused.json",
        "tex/half/a.webp",
        "tex/../index.json",
    ]) {
        assert.equal((await get(url)).status, 404);
    }
    unlinkSync(path.join(fx, texture.file));
    symlinkSync(path.join(fx, "../secret.webp"), path.join(fx, texture.file));
    put(root, "public/assets/local/secret.webp");
    assert.equal((await get("tex/a%20b.webp")).status, 404);
});

test("FX serves and exports the same unit cast binding and its prefab dependencies", async (t) => {
    const { root, fx } = fixture(t);
    const bindings = path.join(root, "bindings");
    const prefab = "lisa_attack_01_start";
    const file = `prefabs/${prefab}.json`;
    put(fx, "index.json", JSON.stringify({ prefabs: { [prefab]: { file } } }));
    put(fx, file, JSON.stringify({ meshes: ["flash"] }));
    put(fx, "mesh/flash.json", "{}");
    const cast = [{ prefab, oneshot: true, startEvent: "ON_CAST_START", endEvent: "ON_CAST_END" }];
    put(bindings, "fx-bindings/operators.json", JSON.stringify({
        char_358_lisa: { modes: { Default: { attack: { effects: [{ cast }] } } } },
    }));
    put(bindings, "fx-bindings/mounts.json", JSON.stringify({
        [prefab]: { follow: "MUZZLE", spawn: "NONE", rotate: "NONE", holdByOwner: true },
    }));
    const bodies = { token_a: "body" };
    put(bindings, "fx-bindings/unit-bodies.json", JSON.stringify(bodies));

    const middleware = createFxAssetMiddleware(root, bindings);
    const get = async url => JSON.parse((await request(middleware, url)).body);
    const manifest = await get(FX_ASSET_PREFIX + "manifest.json");
    assert.deepEqual(manifest.bindings, { char_358_lisa: "bindings/char_358_lisa.json" });
    assert.deepEqual(manifest.prefabs, { [prefab]: file });
    assert.deepEqual(manifest.meshes, { flash: "mesh/flash.json" });
    const url = FX_ASSET_PREFIX + manifest.bindings.char_358_lisa;
    const binding = await get(url);
    assert.match(JSON.stringify(binding), /lisa_attack_01_start/);
    assert.deepEqual(await get("/unit-bodies.json"), bodies);
    assert.equal((await request(middleware, FX_ASSET_PREFIX + "operators.json")).status, 404);

    const output = path.join(root, "output");
    await exportMedia(root, output, bindings);
    const read = name => JSON.parse(readFileSync(path.join(output, name), "utf8"));
    assert.deepEqual(read(FX_ASSET_PREFIX + "manifest.json"), manifest);
    assert.deepEqual(read(url), binding);
    assert.deepEqual(read("/unit-bodies.json"), bodies);
});

test("FX omits missing and unsafe references and rejects an escaped index", async (t) => {
    const { root, fx } = fixture(t);
    const manifest = () =>
        request(createFxAssetMiddleware(root), FX_ASSET_PREFIX + "manifest.json");
    assert.equal((await manifest()).status, 404);
    put(root, "public/assets/local/secret.json", "{}");
    put(
        fx,
        "index.json",
        JSON.stringify({
            generic: { tile: { mire: "missing", infection: "outside" } },
            prefabs: {
                missing: { file: "prefabs/missing.json" },
                outside: { file: "prefabs/../../secret.json" },
            },
        }),
    );
    assert.deepEqual(JSON.parse((await manifest()).body), {
        tiles: {},
        hits: {},
        projectiles: {},
        prefabs: {},
        textures: {},
    });
    unlinkSync(path.join(fx, "index.json"));
    symlinkSync("../secret.json", path.join(fx, "index.json"));
    assert.equal((await manifest()).status, 404);
});

test("FX preserves contact order and includes only meshes declared by selected prefabs", async t => {
    const { root, fx } = fixture(t);
    const prefabs = {};
    for (const id of ["flash", "spark", "shield", "landing", "pool", "unused"]) {
        prefabs[id] = { file: `prefabs/${id}.json`, looping: id === "pool" };
        put(fx, prefabs[id].file, JSON.stringify({ meshes: [id === "shield" ? "shell" : id] }));
    }
    put(fx, "mesh/shell.json", "{}");
    put(fx, "mesh/spark.json", "{}");
    put(fx, "mesh/unused.json", "{}");
    put(root, "fx-bindings/projectile-links.json", JSON.stringify({ areas: { puddle: "flask" } }));
    put(fx, "index.json", JSON.stringify({
        prefabs,
        projectiles: {
            bomb: { onHit: ["spark", "missing", "flash"] },
            flask: { main: null, toTargetOnStart: ["flash"], onReached: ["landing", "pool"] },
        },
        units: {
            gunner: { projectiles: ["bomb", "flask"] },
            char_311_mudrok: { talents: { 1: { effects: ["shield"] }, 2: { effects: ["unused"] } } },
        },
    }));
    const middleware = createFxAssetMiddleware(root, root);
    const get = url => request(middleware, FX_ASSET_PREFIX + url);
    const manifest = JSON.parse((await get("manifest.json")).body);
    assert.deepEqual(manifest.projectileHits, { bomb: ["spark", "flash"] });
    assert.deepEqual(manifest.projectiles, { flask: null, puddle: null });
    assert.deepEqual(manifest.projectileTargetStarts, { flask: ["flash"] });
    assert.deepEqual(manifest.projectileArrivals, { flask: ["landing"] });
    assert.deepEqual(manifest.projectileAreas, { flask: ["pool"], puddle: ["pool"] });
    assert.deepEqual(manifest.unitProjectiles, { gunner: ["bomb", "flask"] });
    assert.deepEqual(manifest.unitEffects, { char_311_mudrok: ["shield"] });
    assert.deepEqual(manifest.meshes, { shell: "mesh/shell.json", spark: "mesh/spark.json" });
    assert.equal((await get("mesh/shell.json")).status, 200);
    assert.equal((await get("mesh/unused.json")).status, 404);
    assert.equal((await get("prefabs/unused.json")).status, 404);
});
