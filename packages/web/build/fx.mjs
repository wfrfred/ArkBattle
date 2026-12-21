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

function projectileGroups(index, available, aliases) {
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
    const unitSkills = {};
    for (const [unit, entries] of Object.entries(record(aliases))) {
        for (const [skill, native] of Object.entries(entries)) {
            if (skills.has(native)) (unitSkills[unit] ??= {})[skill] = skills.get(native);
        }
    }
    return {
        ...(units.size && { unitProjectiles: Object.fromEntries(units) }),
        ...(skills.size && { skillProjectiles: Object.fromEntries(skills) }),
        ...(Object.keys(unitSkills).length && { unitSkillProjectiles: unitSkills }),
    };
}

function arrivalGroup(entry) {
    if (entry?.movement !== null) return "projectileArrivals";
    const behaviours = list(entry.behaviours);
    const attachment = behaviours.find((row) => row.class === "AttachToTarget")?.fields;
    if (!attachment) return "projectileArrivals";
    // Fixed placements can wait after reaching the tile, or detonate on their only contact.
    if (attachment._checkReached && attachment._delayAfterReached) return "projectileStarts";
    const simple = behaviours.find((row) => row.class === "SimpleProjectile")?.fields;
    if (
        !attachment._checkReached &&
        !attachment._immediatelyReach &&
        (attachment._forceReachedWhenTimeup || simple?._alwaysReachInTheEnd)
    ) {
        return "projectileHits";
    }
    return "projectileArrivals";
}

function projectileEffects(index, bindingsRoot, selectPrefab) {
    const links = readBindingTable(bindingsRoot, "fx-bindings/projectile-links.json");
    const extracted = readBindingTable(bindingsRoot, "fx-bindings/projectiles.json");
    const mounts = readBindingTable(bindingsRoot, "fx-bindings/mounts.json");
    const entries = record(index.projectiles);
    const definitions = record(index.prefabs);
    const projectiles = {};
    const projectileMounts = {};
    const effects = {};
    const available = new Set();

    function bind(group, key, ids) {
        const selected = ids.filter(selectPrefab);
        if (selected.length) {
            const table = (effects[group] ??= {});
            (table[key] ??= []).push(...selected);
            if (
                group === "projectileStarts" ||
                group === "projectileTargetStarts" ||
                group === "projectileTargetLoops"
            ) {
                for (const id of selected) {
                    if (mounts?.[id]) projectileMounts[id] = mounts[id];
                }
            }
            available.add(key);
        }
    }
    const loops = (id) => definitions[id]?.looping === true;
    const once = (id) => definitions[id]?.looping === false;
    function role(key, name) {
        return list(extracted?.[key]?.[name] ?? entries[key]?.[name]);
    }

    const areas = record(links?.areas);
    for (const [key, entry] of Object.entries(entries)) {
        const main = entry?.main;
        if (main === null || main === "common_empty") {
            projectiles[key] = null;
        } else if (selectPrefab(main)) {
            projectiles[key] = main;
            available.add(key);
        }
        const starts = role(key, "onStart");
        const targets = role(key, "toTargetOnStart");
        const tiles = role(key, "toTileOnStart");
        const reached = role(key, "onReached");
        bind("projectileHits", key, role(key, "onHit"));
        bind("projectileStarts", key, [...starts, ...tiles].filter(once));
        bind("projectileTargetStarts", key, targets.filter(once));
        bind("projectileLoops", key, [...starts, ...tiles].filter(loops));
        bind("projectileTargetLoops", key, targets.filter(loops));
        if (reached.length) bind(arrivalGroup(entry), key, reached.filter(once));
        if (!areas[key]) bind("projectileAreas", key, reached.filter(loops));
    }
    // A separate area owner may have no entry in the media pack.
    for (const [owner, origin] of Object.entries(areas)) {
        projectiles[owner] ??= null;
        bind("projectileAreas", owner, role(origin, "onReached").filter(loops));
    }
    return {
        projectiles,
        ...effects,
        ...(Object.keys(projectileMounts).length && { projectileMounts }),
        ...projectileGroups(index, available, links?.skills),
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
    const enemyDeath = index.generic?.die?.enemy;
    const deaths = selectPrefab(enemyDeath) ? { ENEMY: enemyDeath } : undefined;
    const shots = projectileEffects(index, bindingsRoot, selectPrefab);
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
        const { file, wrapU, wrapV, filter, srgb, mips } = record(value);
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
            textures.set(key, {
                file: image.url,
                wrapU,
                wrapV,
                filter,
                srgb,
                ...(Number.isInteger(mips) && mips > 0 && { mips }),
            });
        }
    }
    return {
        manifest: {
            tiles,
            hits,
            ...(deaths && { deaths }),
            ...shots,
            ...(unitEffects.size && { unitEffects: Object.fromEntries(unitEffects) }),
            ...(bindingPaths.size && { bindings: Object.fromEntries(bindingPaths) }),
            prefabs: Object.fromEntries(prefabs),
            ...(meshes.size && { meshes: Object.fromEntries(meshes) }),
            textures: Object.fromEntries(textures),
        },
        files,
        bindings,
    };
}
