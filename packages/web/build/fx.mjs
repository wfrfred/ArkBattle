import path from "node:path";
import { compileFxBindings } from "./fx-bindings.mjs";
import {
    directory,
    fileWithin,
    localAsset,
    publicAssetDirectory,
    readBindingTable,
    readJson,
    record,
} from "./local-assets.mjs";

export const FX_ASSET_PREFIX = "/__arkbattle-fx/";

function list(value) {
    return Array.isArray(value) ? value : [];
}

function projectileKeys(entry) {
    return [
        ...list(entry?.projectiles),
        entry?.projectileKey,
        ...list(entry?.extraProjectileKeys),
        entry?.additionalProjectile,
        ...list(entry?.additionalProjectiles),
    ].filter((key) => typeof key === "string");
}

function skillProjectiles(skill) {
    return [skill, ...list(skill?.abilities), ...list(skill?.uses)].flatMap(projectileKeys);
}

function projectileGroups(index, available) {
    const units = new Map();
    const skills = new Map();
    function add(groups, id, keys) {
        const selected = new Set(groups.get(id));
        for (const key of keys) {
            if (available.has(key)) {
                selected.add(key);
            }
        }
        if (selected.size) groups.set(id, [...selected]);
    }

    for (const [id, skill] of Object.entries(record(index.skills))) {
        add(skills, id, skillProjectiles(skill));
    }
    for (const [id, unit] of Object.entries(record(index.units))) {
        const modes = list(unit?.modes);
        const modeSkills = new Map();
        for (const [skillId, skill] of Object.entries(record(unit?.skills))) {
            // Enemy skill names such as "crossattack" are local to the variant.
            if (unit.kind === "enemy" || id.startsWith("enemy_")) {
                add(units, id, skillProjectiles(skill));
            } else {
                add(skills, skillId, skillProjectiles(skill));
                const mode = skill?.mode > 0 && modes[skill.mode];
                if (mode?.name) {
                    modeSkills.set(mode.name, [...(modeSkills.get(mode.name) ?? []), skillId]);
                }
            }
        }

        function addForMode(name, keys) {
            // A directional variant such as S2[Down] shares the skill's S2 mode.
            const owners = modeSkills.get(name) ?? modeSkills.get(name?.split("[")[0]);
            if (owners) {
                for (const skillId of owners) add(skills, skillId, keys);
            } else {
                add(units, id, keys);
            }
        }

        const unassigned = new Set(projectileKeys(unit));
        for (const mode of modes) {
            const keys = projectileKeys(mode?.attack);
            for (const key of keys) unassigned.delete(key);
            addForMode(mode?.name, keys);
        }
        for (const ability of list(unit?.abilities)) {
            const keys = projectileKeys(ability);
            const names = list(ability?.modes);
            if (!names.length) add(units, id, keys);
            for (const name of names) addForMode(name, keys);
        }
        for (const talent of Object.values(record(unit?.talents))) {
            add(units, id, projectileKeys(talent));
        }
        add(units, id, unassigned);
    }
    return {
        ...(units.size && { unitProjectiles: Object.fromEntries(units) }),
        ...(skills.size && { skillProjectiles: Object.fromEntries(skills) }),
    };
}

export function readUnitBodies(bindingsRoot) {
    return readBindingTable(bindingsRoot, "fx-bindings/unit-bodies.json");
}

export function createLocalFxAssets(mediaRoot, bindingsRoot) {
    return buildFxAssets(mediaRoot, readUnitBodies(bindingsRoot), bindingsRoot);
}

export function buildFxAssets(mediaRoot, unitBodies, bindingsRoot) {
    const assets = publicAssetDirectory(mediaRoot);
    const root = assets && directory(assets, "local/fx");
    const index = root && readJson(fileWithin(root, "index.json"));
    if (!index) {
        return undefined;
    }

    const files = new Map();
    const prefabs = new Map();
    const definitions = record(index.prefabs);
    function selectPrefab(id) {
        if (prefabs.has(id)) return true;
        const relative = typeof id === "string" && id && definitions[id]?.file;
        if (typeof relative !== "string" || !/^prefabs\/[^/]+\.json$/.test(relative)) {
            return false;
        }
        const file = localAsset(root, relative, "application/json; charset=utf-8");
        if (!file) return false;
        files.set(file.url, file);
        prefabs.set(id, file.url);
        return true;
    }

    function select(entries) {
        return Object.fromEntries(entries.filter(([, id]) => selectPrefab(id)));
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

    const projectileHits = new Map();
    const projectileArrivals = new Map();
    for (const [key, entry] of Object.entries(record(index.projectiles))) {
        const hits = list(entry?.onHit).filter(selectPrefab);
        if (hits.length) projectileHits.set(key, hits);
        // Persistent fields need an owner and an end event beyond the projectile's lifetime.
        const arrivals = list(entry?.onReached).filter(
            (id) => definitions[id]?.looping === false && selectPrefab(id),
        );
        if (arrivals.length) projectileArrivals.set(key, arrivals);
    }
    const available = new Set([
        ...Object.keys(projectiles),
        ...projectileHits.keys(),
        ...projectileArrivals.keys(),
    ]);
    const unitEffects = new Map();
    for (const [unit, body] of Object.entries(unitBodies ?? {})) {
        if (selectPrefab(body)) unitEffects.set(unit, [body]);
    }
    const shield = list(index.units?.char_311_mudrok?.talents?.[1]?.effects).filter(selectPrefab);
    if (shield.length) unitEffects.set("char_311_mudrok", shield);

    const webs = list(index.units?.enemy_9036_acweb?.talents?.Bundling?.effects).filter(
        selectPrefab,
    );
    if (webs.length) unitEffects.set("enemy_9036_acweb", webs);

    const bindings = compileFxBindings(bindingsRoot, selectPrefab, new Set(Object.values(hits)));
    const bindingPaths = new Map();
    for (const name of bindings.keys()) {
        bindingPaths.set(path.posix.basename(name, ".json"), name);
    }

    const meshes = new Map();
    for (const id of prefabs.keys()) {
        const prefab = readJson(fileWithin(root, definitions[id].file));
        for (const key of list(prefab?.meshes)) {
            if (typeof key !== "string" || !/^[^/]+$/.test(key) || meshes.has(key)) {
                continue;
            }
            const mesh = localAsset(root, `mesh/${key}.json`, "application/json; charset=utf-8");
            if (mesh) {
                files.set(mesh.url, mesh);
                meshes.set(key, mesh.url);
            }
        }
    }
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
            ...(projectileHits.size && { projectileHits: Object.fromEntries(projectileHits) }),
            ...(projectileArrivals.size && {
                projectileArrivals: Object.fromEntries(projectileArrivals),
            }),
            ...(unitEffects.size && { unitEffects: Object.fromEntries(unitEffects) }),
            ...projectileGroups(index, available),
            ...(bindingPaths.size && { bindings: Object.fromEntries(bindingPaths) }),
            prefabs: Object.fromEntries(prefabs),
            ...(meshes.size && { meshes: Object.fromEntries(meshes) }),
            textures: Object.fromEntries(textures),
        },
        files,
        bindings,
    };
}
