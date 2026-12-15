import { createReadStream, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

export const SPINE_ASSET_PREFIX = "/__arkbattle-spine/";

const roles = ["idle", "deploy", "attack", "attackDown", "skill", "die", "move", "stun"];
const types = {
    ".skel": "application/octet-stream",
    ".atlas": "text/plain; charset=utf-8",
    ".png": "image/png",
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

function asset(root, url, extension, directories = ["spine", "local/spine"]) {
    if (
        typeof url !== "string" ||
        !directories.some((dir) => url.startsWith(`/assets/${dir}/`)) ||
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

/**
 * Normalize only skeleton, atlas, texture, animation and model-scale metadata from the
 * supplied local manifests. No resource is copied and unrelated data is excluded.
 */
export function createLocalSpineAssets(spineRoot, includeArtwork = false) {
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
        if (id === "char_311_mudrok") {
            // Mudrock has no S1 animation. The legacy manifest lists S2 and S3 one slot early.
            for (const view of [front, back]) {
                const skills = view?.animations.skills;
                if (skills?.[0]?.loop === "Skill_1" && skills[1]?.loop === "Skill_2_Attack") {
                    skills[2] = skills[1];
                    skills[1] = skills[0];
                    delete skills[0];
                }
            }
        }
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
    return {
        artwork: includeArtwork ? artwork(source, root, files) : undefined,
        manifest: {
            units: Object.fromEntries(units),
        },
        files,
    };
}

function artwork(source, root, files) {
    function image(url, directory) {
        const file = asset(root, url, ".png", [directory]);
        if (file) {
            files.set(file.url, file);
            return file.url;
        }
    }

    function index(entries, directory) {
        return Object.fromEntries(
            Object.entries(record(entries)).map(([id, url]) => [id, image(url, directory)]),
        );
    }

    const chars = Object.entries(record(source.chars));
    const portraits = (key, directory) =>
        Object.fromEntries(chars.map(([id, item]) => [id, image(record(item)[key], directory)]));
    const skills = record(source.skills);
    const prof = record(source.prof);
    return {
        avatar: portraits("avatar", "char/avatar"),
        avatarE2: portraits("avatarE2", "char/avatar"),
        portrait: portraits("portrait", "char/portrait"),
        portraitE2: portraits("portraitE2", "char/portrait"),
        skill: Object.fromEntries(
            Object.entries(record(source.skillsById)).map(([id, icon]) => [
                id,
                image(skills[icon], "skill"),
            ]),
        ),
        module: index(source.modules, "module"),
        profession: index(prof.battlecard, "prof"),
        branch: index(prof.sub, "prof/sub"),
        enemy: Object.fromEntries(
            Object.entries(record(source.enemies)).map(([id, item]) => [
                id,
                image(record(item).icon, "enemy"),
            ]),
        ),
    };
}

export function createSpineAssetMiddleware(spineRoot) {
    const source = createLocalSpineAssets(spineRoot, true);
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
        if (relative === "artwork.json") {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(
                request.method === "HEAD" ? undefined : JSON.stringify(source?.artwork ?? {}),
            );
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
