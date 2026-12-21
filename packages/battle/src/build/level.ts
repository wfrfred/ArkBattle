import type { EnemyReference } from "../content/enemies/resolver.js";
import { hiddenTokens } from "../content/level/activation.js";
import { parseEnemyReference } from "../content/level/schedule.js";
import { createField, type FieldSources } from "../content/level/create.js";
import type { PreparedLevel } from "../content/loader.js";
import { denseArray, isRecord, record, type JsonObject } from "../data/json.js";
import { parseMapMatrix } from "../data/level.js";
import { captureReads } from "./records.js";

export function prepareLevel(level: JsonObject, sources: FieldSources): PreparedLevel {
    const characters: Record<string, unknown> = {};
    const skills: Record<string, unknown> = {};
    createField(level, {
        tables: {
            characters: captureReads(sources.tables.characters, characters),
            skills: captureReads(sources.tables.skills, skills),
        },
        tileDeploymentPrefabs: sources.tileDeploymentPrefabs,
    });

    // Branch selection happens after packaging, so field initialization never reads these rows.
    for (const { instance, id } of hiddenTokens(level)) {
        if (!Object.hasOwn(sources.tables.characters, id)) {
            continue;
        }

        const character = sources.tables.characters[id];
        characters[id] = character;

        if (
            typeof instance.skillIndex !== "number" ||
            !isRecord(character) ||
            !Array.isArray(character.skills)
        ) {
            continue;
        }

        const skill: unknown = character.skills[instance.skillIndex];
        const skillId = isRecord(skill) ? skill.skillId : undefined;
        if (typeof skillId === "string" && Object.hasOwn(sources.tables.skills, skillId)) {
            skills[skillId] = sources.tables.skills[skillId];
        }
    }

    const map = record(level.mapData, "map data");
    const tiles = denseArray(map.tiles, "tile definitions");
    const indices = new Set(parseMapMatrix(map.map, tiles.length).flat());
    const remaining = new Set([...indices].map((index) => record(tiles[index], "tile").tileKey));
    const tileDeploymentPrefabs = sources.tileDeploymentPrefabs.filter((entry) =>
        remaining.delete(entry.prefabKey),
    );

    return { level, sources: { tables: { characters, skills }, tileDeploymentPrefabs } };
}

export function levelOverrides(
    stages: Iterable<PreparedLevel>,
    selected: ReadonlySet<string>,
): EnemyReference[] {
    const references: EnemyReference[] = [];

    for (const { level } of stages) {
        for (const raw of denseArray(level.enemyDbRefs ?? [], "level.enemyDbRefs")) {
            const ref = record(raw, "enemy reference");
            if (
                ref.useDb === true &&
                ref.overwrittenData != null &&
                typeof ref.id === "string" &&
                selected.has(ref.id)
            ) {
                references.push(parseEnemyReference(ref));
            }
        }
    }

    return references;
}
