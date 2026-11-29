import { createReadStream, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

export const SPINE_ASSET_PREFIX = "/__arkbattle-spine/";

const roles = ["idle", "deploy", "attack", "attackDown", "skill", "die", "move", "stun"];
const types = {
    ".skel": "application/octet-stream",
    ".atlas": "text/plain; charset=utf-8",
    ".png": "image/png",
    ".js": "text/javascript; charset=utf-8",
};

function record(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function readJson(file) {
    try {
        return JSON.parse(readFileSync(file, "utf8"));
    } catch {
        return undefined;
    }
}

function directory(file) {
    try {
        const root = realpathSync(file);
        return statSync(root).isDirectory() ? root : undefined;
    } catch {
        return undefined;
    }
}

// The explicitly linked asset directory is the boundary; child links may not escape it.
function fileWithin(root, relative) {
    try {
        const file = realpathSync(path.join(root, relative));
        const actual = path.relative(root, file);
        if (actual === ".." || actual.startsWith(`..${path.sep}`) || path.isAbsolute(actual)) {
            return undefined;
        }
        return statSync(file).isFile() ? file : undefined;
    } catch {
        return undefined;
    }
}

function asset(root, url, extension) {
    if (
        typeof url !== "string" ||
        !(url.startsWith("/assets/spine/") || url.startsWith("/assets/local/spine/")) ||
        path.posix.extname(url) !== extension ||
        url.includes("\\") ||
        url.includes("\0")
    ) {
        return undefined;
    }
    const parts = url.slice("/assets/".length).split("/");
    if (parts.some((part) => part === "" || part === "." || part === "..")) {
        return undefined;
    }
    const relative = parts.join("/");
    if (fileWithin(root, relative) === undefined) {
        return undefined;
    }
    return {
        url: parts.map(encodeURIComponent).join("/"),
        root,
        relative,
        contentType: types[extension],
    };
}

function animation(value) {
    if (typeof value === "string") {
        return value.length > 0 ? value : undefined;
    }
    const source = record(value);
    const entries = Object.entries(source).filter(
        ([name, clip]) =>
            ["begin", "loop", "end", "idle"].includes(name) &&
            typeof clip === "string" &&
            clip.length > 0,
    );
    return entries.length > 0
        ? {
              ...Object.fromEntries(entries),
              ...(source.via === "attack" ? { via: "attack" } : {}),
          }
        : undefined;
}

function animations(value) {
    const source = record(value);
    const entries = roles.flatMap((role) => {
        const clip = animation(source[role]);
        return clip === undefined ? [] : [[role, clip]];
    });
    const skills = Object.entries(record(source.skills)).flatMap(([key, value]) => {
        const clip = animation(value);
        return clip === undefined ? [] : [[key, clip]];
    });
    return {
        ...Object.fromEntries(entries),
        ...(skills.length > 0 ? { skills: Object.fromEntries(skills) } : {}),
    };
}

function bounds(value) {
    const { x, y, width, height } = record(value);
    return [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0
        ? { x, y, width, height }
        : undefined;
}

function enemyScale(value) {
    const { modelScale, modelScaleY } = record(value);
    // The authored model factors have the same usable ranges as Stronghold.
    return {
        ...(Number.isFinite(modelScale) && modelScale > 0.05 && modelScale < 20
            ? { modelScale }
            : {}),
        ...(Number.isFinite(modelScaleY) && modelScaleY > 0.2 && modelScaleY < 5
            ? { modelScaleY }
            : {}),
    };
}

function model(root, value, files) {
    const source = record(value);
    const skeleton = asset(root, source.skel, ".skel");
    const atlas = asset(root, source.atlas, ".atlas");
    const textures = Array.isArray(source.textures)
        ? source.textures.map((texture) => asset(root, texture, ".png"))
        : [];
    if (!skeleton || !atlas || textures.length === 0 || textures.some((entry) => !entry)) {
        return undefined;
    }
    for (const file of [skeleton, atlas, ...textures]) {
        files.set(file.url, file);
    }
    const size = bounds(source.bounds);
    return {
        skeleton: skeleton.url,
        atlas: atlas.url,
        textures: textures.map((entry) => entry.url),
        premultipliedAlpha: source.pma === true,
        animations: animations(source.anims),
        ...(size === undefined ? {} : { bounds: size }),
    };
}

function localModel(root, value, localGroups, files) {
    const source = record(value);
    const group = record(localGroups[source.group]);
    const lookup = (name) => record(group[name]).path;
    return model(
        root,
        {
            ...source,
            skel: lookup(source.skel),
            atlas: lookup(source.atlas),
            textures: Array.isArray(source.textures) ? source.textures.map(lookup) : [],
        },
        files,
    );
}

function runtimeFiles(spineRoot, files) {
    const root = directory(path.join(spineRoot, "runtime"));
    if (!root) {
        return undefined;
    }
    const scripts = ["pixi.min.js", "pixi-spine.js"];
    if (scripts.some((name) => fileWithin(root, name) === undefined)) {
        return undefined;
    }
    const [pixi, spine] = scripts.map((relative) => {
        const url = `runtime/${relative}`;
        files.set(url, { url, root, relative, contentType: types[".js"] });
        return url;
    });
    return { pixi, spine };
}

/**
 * Normalize only skeleton, atlas, texture, animation and model-scale metadata from the
 * supplied local manifests. No resource is copied and unrelated data is excluded.
 */
export function createLocalSpineAssets(spineRoot) {
    const root = directory(path.join(spineRoot, "assets"));
    const source = readJson(path.join(spineRoot, "manifest.json"));
    if (!root || !source) {
        return undefined;
    }
    const localGroups = record(readJson(path.join(spineRoot, "local-assets.json"))?.groups);
    const enemyDefinitions = record(readJson(path.join(spineRoot, "enemies.json")));
    const files = new Map();
    const units = new Map();
    for (const [id, value] of Object.entries(record(source.chars))) {
        const variants = record(record(value).spine);
        const front = model(root, variants.front, files);
        if (!front) {
            continue;
        }
        const back = model(root, variants.back, files);
        units.set(id, { front, ...(back ? { back } : {}) });
    }
    for (const [category, isEnemy] of [
        [source.enemies, true],
        [source.tokens, false],
    ]) {
        for (const [id, value] of Object.entries(record(category))) {
            const entry = record(value);
            const front =
                model(root, entry.spine, files) ??
                localModel(root, entry.spineLocal, localGroups, files);
            if (front) {
                units.set(id, {
                    front: isEnemy ? { ...front, ...enemyScale(enemyDefinitions[id]) } : front,
                });
            }
        }
    }
    const runtime = runtimeFiles(spineRoot, files);
    return {
        manifest: {
            units: Object.fromEntries(units),
            ...(runtime ? { runtime } : {}),
        },
        files,
    };
}

export function createSpineAssetMiddleware(spineRoot) {
    const source = createLocalSpineAssets(spineRoot);
    return (request, response, next) => {
        const url = request.url?.split("?")[0];
        if (!url?.startsWith(SPINE_ASSET_PREFIX)) {
            next();
            return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
            response.statusCode = 405;
            response.end();
            return;
        }
        const relative = url.slice(SPINE_ASSET_PREFIX.length);
        response.setHeader("Cache-Control", "no-store");
        if (relative === "manifest.json" && source) {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(request.method === "HEAD" ? undefined : JSON.stringify(source.manifest));
            return;
        }
        const file = source?.files.get(relative);
        const resolved = file && fileWithin(file.root, file.relative);
        if (!resolved) {
            response.statusCode = 404;
            response.end();
            return;
        }
        response.setHeader("Content-Type", file.contentType);
        if (request.method === "HEAD") {
            response.end();
            return;
        }
        const stream = createReadStream(resolved);
        stream.on("error", () => {
            if (!response.headersSent) {
                response.statusCode = 404;
            }
            response.end();
        });
        stream.pipe(response);
    };
}

/** Local development/preview only; build and public packages contain no linked assets. */
export function spineAssetsPlugin(repoRoot) {
    const spineRoot = path.join(repoRoot, "assets/spine");
    const configure = (server) => {
        server.middlewares.use(createSpineAssetMiddleware(spineRoot));
    };
    return {
        name: "arkbattle-local-spine-assets",
        apply: "serve",
        configureServer: configure,
        configurePreviewServer: configure,
    };
}
