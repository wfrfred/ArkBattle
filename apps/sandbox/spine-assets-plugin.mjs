import path from "node:path";
import {
    assetMiddleware,
    fileWithin,
    localAsset,
    publicAssetDirectory,
    readJson,
    record,
} from "./local-assets.mjs";

export const SPINE_ASSET_PREFIX = "/__arkbattle-spine/";

const roles = ["idle", "deploy", "attack", "attackDown", "skill", "die", "move", "stun"];
const types = {
    ".skel": "application/octet-stream",
    ".atlas": "text/plain; charset=utf-8",
    ".png": "image/png",
};

function asset(root, url, extension, directories = ["spine", "local/spine"]) {
    if (
        typeof url !== "string" ||
        !directories.some((dir) => url.startsWith(`/assets/${dir}/`)) ||
        path.posix.extname(url) !== extension
    ) {
        return undefined;
    }
    return localAsset(root, url.slice("/assets/".length), types[extension]);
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

function modelMounts(points, modes, face) {
    function point(...names) {
        for (const side of [face, "all", "front", "back"]) {
            for (const name of names) {
                const { pos, bone } = record(points[name]?.[side]);
                if (!Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite)) {
                    continue;
                }
                // Stronghold stores root offsets as right, north, down. Three uses right, up, south.
                const [x, y, z] = pos;
                return {
                    offset: [x, -z || 0, -y || 0],
                    ...(typeof bone === "string" && bone ? { bone } : {}),
                };
            }
        }
    }

    function specialMount(name) {
        if (name === "GROUND") {
            return { offset: [0, 0, 0] };
        }
        const index = typeof name === "string" && /^SPECIAL_(\d+)$/.exec(name)?.[1];
        if (index) {
            return point(
                `Special${index}`,
                `SpecialPoint${index}`,
                `Special_${index}`,
                `SecialPoint${index}`,
            );
        }
    }

    const muzzle = point("Muzzle", "MuzzlePoint", "muzzle");
    const hit = point("HitPoint", "Hit", "hitPoint");
    const projectiles = [];
    for (const mode of Array.isArray(modes) ? modes : []) {
        const { projectileKey, mount, mountGroup } = record(mode?.attack);
        if (typeof projectileKey !== "string" || !projectileKey) {
            continue;
        }
        const group = Array.isArray(mountGroup?.mounts) ? mountGroup : undefined;
        const resolved = (group?.mounts ?? [mount]).map(specialMount).filter(Boolean);
        if (resolved.length) {
            projectiles.push([
                projectileKey,
                { points: resolved, ...(group?.loop === "RANDOM" ? { random: true } : {}) },
            ]);
        }
    }
    if (muzzle || hit || projectiles.length) {
        return {
            ...(muzzle ? { muzzle } : {}),
            ...(hit ? { hit } : {}),
            ...(projectiles.length ? { projectiles: Object.fromEntries(projectiles) } : {}),
        };
    }
}

function attachMounts(units, fx) {
    if (fx?.version !== 3) {
        return;
    }
    const skins = record(fx.skins);
    for (const [id, views] of units) {
        const unit = record(fx.units?.[id]);
        const points = record(skins[unit.skin]?.points ?? skins[id]?.points);
        for (const [face, view] of Object.entries(views)) {
            const mounts = modelMounts(points, unit.modes, face);
            if (mounts) {
                view.mounts = mounts;
            }
        }
    }
}

/**
 * Normalize only skeleton, atlas, texture, animation, mount and model-scale metadata from the
 * supplied local manifests. No resource is copied and unrelated data is excluded.
 */
export function createLocalSpineAssets(mediaRoot, includeArtwork = false) {
    const root = publicAssetDirectory(mediaRoot);
    const data = path.join(mediaRoot, "data");
    const source = readJson(path.join(data, "assets.json"));
    if (!root || !source) {
        return undefined;
    }
    const localGroups = record(readJson(path.join(data, "local-assets.json"))?.groups);
    const enemyDefinitions = record(readJson(path.join(data, "enemies.json")));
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
    attachMounts(units, readJson(fileWithin(root, "local/fx/index.json")));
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
        skillReady: image(record(source.ui)["battleUi/skill_ready"], "ui/battleUi"),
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

export function createSpineAssetMiddleware(mediaRoot) {
    const source = createLocalSpineAssets(mediaRoot, true);
    return assetMiddleware(
        SPINE_ASSET_PREFIX,
        source?.files,
        new Map([
            ["manifest.json", source?.manifest],
            ["artwork.json", source?.artwork ?? {}],
        ]),
    );
}

/** Local development/preview only; build and public packages contain no linked assets. */
export function spineAssetsPlugin(mediaRoot) {
    const configure = (server) => {
        server.middlewares.use(createSpineAssetMiddleware(mediaRoot));
    };
    return {
        name: "arkbattle-local-spine-assets",
        apply: "serve",
        configureServer: configure,
        configurePreviewServer: configure,
    };
}
