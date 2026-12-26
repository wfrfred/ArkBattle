import path from "node:path";
import {
    directory,
    fileWithin,
    isRecord,
    localAsset,
    publicAssetDirectory,
    readBindingTable,
    readJson,
    record,
} from "./local-assets.mjs";

export const SPINE_ASSET_PREFIX = "/__arkbattle-spine/";

const roles = ["idle", "deploy", "attack", "attackDown", "skill", "die", "move", "stun"];
const types = {
    ".skel": "application/octet-stream",
    ".atlas": "text/plain; charset=utf-8",
    ".png": "image/png",
    ".webp": "image/webp",
    ".json": "application/json; charset=utf-8",
    ".bin": "application/octet-stream",
    ".obj": "model/obj",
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
                `SpecialPoint_${index}`,
                `SPECIAL_${index}`,
                `SecialPoint_${index}`,
            );
        }
    }

    const muzzle = point("Muzzle", "MuzzlePoint", "muzzle", "MUZZLE");
    const hit = point("HitPoint", "Hit", "hitPoint", "HIT", "hit");
    const head = point("HeadPoint", "Head", "headPoint", "HEAD", "head");
    const named = head ? { HEAD: head } : {};
    for (let index = 0; index < 24; index++) {
        const name = `SPECIAL_${index}`;
        const special = specialMount(name);
        if (special) {
            named[name] = special;
        }
    }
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
    const hasNamed = Object.keys(named).length > 0;
    if (muzzle || hit || hasNamed || projectiles.length) {
        return {
            ...(muzzle ? { muzzle } : {}),
            ...(hit ? { hit } : {}),
            ...(hasNamed ? { named } : {}),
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

function attachBindings(units, bindingsRoot) {
    const bindings = new Map();
    for (const [kind, filename] of [
        ["operator", "operators.json"],
        ["enemy", "enemies.json"],
    ]) {
        const table = readBindingTable(bindingsRoot, `spine-bindings/${filename}`);
        for (const [id, entry] of Object.entries(table ?? {})) {
            const unit = units.get(id);
            if (!unit || !/^[a-zA-Z0-9_-]+$/.test(id) || !isRecord(entry)) continue;
            unit.binding = `bindings/${id}.json`;
            bindings.set(unit.binding, { [kind]: entry });
        }
    }
    return bindings;
}

export function createLocalSpineAssets(mediaRoot, includeArtwork = false, bindingsRoot) {
    const root = publicAssetDirectory(mediaRoot);
    const data = directory(path.join(mediaRoot, "data"));
    if (!data) return undefined;
    const source = readJson(fileWithin(data, "assets.json"));
    if (!root || !source) {
        return undefined;
    }
    const localGroups = record(readJson(fileWithin(data, "local-assets.json"))?.groups);
    const enemyDefinitions = record(readJson(fileWithin(data, "enemies.json")));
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
    attachMounts(units, readJson(fileWithin(root, "local/fx/index.json")));
    const shadow = asset(root, record(source.ui)["battle/sprite_shadow"], ".png", ["ui/battle"]);
    if (shadow) files.set(shadow.url, shadow);
    return {
        bindings: attachBindings(units, bindingsRoot),
        artwork: includeArtwork ? artwork(source, localGroups, root, files) : undefined,
        manifest: {
            ...(shadow && { shadow: shadow.url }),
            units: Object.fromEntries(units),
        },
        files,
    };
}

function artwork(source, localGroups, root, files) {
    function register(url, directory, extension) {
        const file = asset(root, url, extension, [directory]);
        if (file) {
            files.set(file.url, file);
            return file.url;
        }
    }

    const image = (url, directory) => register(url, directory, ".png");

    function localIndex(group, sprites = false) {
        const directory = `local/${group}${sprites ? "/sprites" : ""}`;
        const extensions = sprites ? [".webp", ".png"] : [".json", ".bin", ".png", ".webp", ".obj"];
        const entries = [];
        for (const [id, value] of Object.entries(record(localGroups[group]))) {
            const url = record(value).path;
            if (typeof url !== "string") continue;
            const extension = path.posix.extname(url);
            if (!extensions.includes(extension)) continue;
            const relative = register(url, directory, extension);
            if (relative) {
                entries.push([sprites ? path.posix.basename(url, extension) : id, relative]);
            }
        }
        return Object.fromEntries(entries);
    }

    const scenes = {};
    for (const group of Object.keys(localGroups)) {
        if (
            /^scene\/act3autochess_m\d{2}$/.test(group) ||
            ["scene/tex", "map/water", "map/fx", "map/common", "mesh/trap_110"].includes(group)
        ) {
            const entries = localIndex(group);
            if (Object.keys(entries).length > 0) scenes[group] = entries;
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
    const ui = record(source.ui);
    const shop = {};
    for (const [id, url] of Object.entries(ui)) {
        const group = /^(shopPanel|shopCard|shopLevelSprite|chessLevelSprite)\/[^/]+$/.exec(
            id,
        )?.[1];
        if (group) {
            shop[id] = image(url, `ui/${group}`);
        }
    }
    return {
        skillReady: image(ui["battleUi/skill_ready"], "ui/battleUi"),
        boss: image(ui["hudPanel/icon_boss"], "ui/hudPanel"),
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
        bond: index(source.bonds, "bond"),
        item: index(source.items, "item"),
        shop,
        scenes,
        theme: localIndex("themes/ac_n_initial", true),
        module: index(source.modules, "module"),
        profession: index(prof.battlecard, "prof"),
        professionMark: index(prof.mark, "prof"),
        branch: index(prof.sub, "prof/sub"),
        enemy: Object.fromEntries(
            Object.entries(record(source.enemies)).map(([id, item]) => [
                id,
                image(record(item).icon, "enemy"),
            ]),
        ),
    };
}
