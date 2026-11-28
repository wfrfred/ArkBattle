import { parseBlackboard, type BlackboardEntry } from "../blackboard.js";
import type { ArknightsPredefinedInstance } from "../level/definition.js";
import { nonemptyString, record, type JsonObject } from "../json.js";

export interface ArknightsResolvedSkill {
    readonly skillId: string;
    readonly prefabKey: string | null;
    readonly level: number;
    readonly blackboard: readonly BlackboardEntry[];
}

function characterSkill(
    instance: ArknightsPredefinedInstance,
    characterValue: unknown,
): JsonObject {
    const character = record(characterValue, "character record");
    if (
        !Array.isArray(character.skills) ||
        instance.skillIndex < 0 ||
        !Object.hasOwn(character.skills, instance.skillIndex)
    ) {
        throw new RangeError(
            `unknown skill index ${instance.skillIndex} for ${instance.inst.characterKey}`,
        );
    }

    return record(character.skills[instance.skillIndex], "character skill");
}

export function resolvePredefinedSkillId(
    instance: ArknightsPredefinedInstance,
    characterValue: unknown,
): string {
    return nonemptyString(characterSkill(instance, characterValue).skillId, "character skill id");
}

export function resolvePredefinedSkillBlackboard(
    instance: ArknightsPredefinedInstance,
    characterValue: unknown,
    skillValue: unknown,
): ArknightsResolvedSkill {
    const selected = characterSkill(instance, characterValue);
    const skillId = nonemptyString(selected.skillId, "character skill id");
    const skill = record(skillValue, "skill record");
    if (skill.skillId !== skillId) {
        throw new TypeError(`skill record does not match ${skillId}`);
    }
    if (!Array.isArray(skill.levels) || skill.levels.length === 0) {
        throw new TypeError(`${skillId} requires skill levels`);
    }

    const level = Math.min(Math.max(instance.mainSkillLvl, 1), skill.levels.length);
    const selectedLevel = record(skill.levels[level - 1], `skill level ${level}`);
    const useDefaultPrefab =
        selected.overridePrefabKey === null ||
        selected.overridePrefabKey === undefined ||
        selected.overridePrefabKey === "";
    const prefabId = useDefaultPrefab ? selectedLevel.prefabId : selected.overridePrefabKey;
    const prefabKey =
        prefabId === null || prefabId === "" ? null : nonemptyString(prefabId, "skill prefab id");

    const blackboard = new Map<string, BlackboardEntry>();

    for (const entry of parseBlackboard(selectedLevel.blackboard, `${skillId} blackboard`, {
        allowEmptyKeys: false,
        allowMissingValueStr: false,
    })) {
        const key = entry.key.toLowerCase();
        if (blackboard.has(key)) {
            throw new TypeError(`${skillId} has duplicate blackboard key ${entry.key}`);
        }

        blackboard.set(key, entry);
    }

    for (const entry of instance.overrideSkillBlackboard ?? []) {
        blackboard.set(entry.key.toLowerCase(), { ...entry });
    }

    return {
        skillId,
        prefabKey,
        level,
        blackboard: [...blackboard.values()],
    };
}
