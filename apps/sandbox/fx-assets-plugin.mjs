import path from "node:path";
import {
    assetMiddleware,
    directory,
    fileWithin,
    localAsset,
    readJson,
    record,
} from "./local-assets.mjs";

export const FX_ASSET_PREFIX = "/__arkbattle-fx/";

export function createLocalFxAssets(spineRoot) {
    const assets = directory(path.join(spineRoot, "assets"));
    const root = assets && directory(assets, "local/fx");
    const index = root && readJson(fileWithin(root, "index.json"));
    if (!index) {
        return undefined;
    }

    const files = new Map();
    const prefabs = new Map();
    const definitions = record(index.prefabs);
    function select(entries) {
        const selected = new Map();
        for (const [key, id] of entries) {
            const relative = typeof id === "string" && id && definitions[id]?.file;
            if (typeof relative !== "string" || !/^prefabs\/[^/]+\.json$/.test(relative)) {
                continue;
            }
            const file = localAsset(root, relative, "application/json; charset=utf-8");
            if (file) {
                files.set(file.url, file);
                prefabs.set(id, file.url);
                selected.set(key, id);
            }
        }
        return Object.fromEntries(selected);
    }

    const tile = record(index.generic?.tile);
    const hit = record(index.generic?.hit);
    const tiles = select(
        Object.entries({
            INFECTION: tile.infection,
            MIRE: tile.mire,
            GRASSLAND: tile.duelGrass,
        }),
    );
    const hits = select(
        Object.entries({
            PHYSICAL: hit.phys,
            ARTS: hit.arts,
            HEAL: hit.heal,
            ENEMY: hit.enemy,
        }),
    );
    const projectiles = select(
        Object.entries(record(index.projectiles)).map(([key, value]) => [key, value?.main]),
    );

    const textures = new Map();
    const catalog = readJson(fileWithin(root, "textures.json"));
    for (const [key, value] of Object.entries(record(catalog?.textures))) {
        const { file, wrapU, wrapV, filter, srgb } = record(value);
        if (
            typeof file !== "string" ||
            !/^tex\/[^/]+\.webp$/.test(file) ||
            ![wrapU, wrapV, filter].every((item) => typeof item === "string") ||
            typeof srgb !== "boolean"
        ) {
            continue;
        }
        const image = localAsset(root, file, "image/webp");
        if (image) {
            files.set(image.url, image);
            textures.set(key, { file: image.url, wrapU, wrapV, filter, srgb });
        }
    }
    return {
        manifest: {
            tiles,
            hits,
            projectiles,
            prefabs: Object.fromEntries(prefabs),
            textures: Object.fromEntries(textures),
        },
        files,
    };
}

export function createFxAssetMiddleware(spineRoot) {
    const source = createLocalFxAssets(spineRoot);
    return assetMiddleware(
        FX_ASSET_PREFIX,
        source?.files,
        new Map([["manifest.json", source?.manifest]]),
    );
}

export function fxAssetsPlugin(repoRoot) {
    const configure = (server) => {
        server.middlewares.use(createFxAssetMiddleware(path.join(repoRoot, "assets/spine")));
    };
    return {
        name: "arkbattle-local-fx-assets",
        apply: "serve",
        configureServer: configure,
        configurePreviewServer: configure,
    };
}
