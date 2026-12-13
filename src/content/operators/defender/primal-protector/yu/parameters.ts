import { secondsToTicks } from "../../../../../core/tick.js";
import { parseBlackboard, value } from "../../../../../data/blackboard.js";
import { denseArray, record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import {
    isUnlocked,
    parseUnlock,
    type Configuration,
    type SkillSelection,
} from "../../../common/parameters/configuration.js";
import { selectParts, type ModuleStage } from "../../../common/parameters/module.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_2026_yu";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard, range } = level;
    const base = {
        id,
        cost,
        durationTicks: secondsToTicks(duration),
        maxHp: value(blackboard, "max_hp"),
    };

    switch (id) {
        case "skchr_yu_1":
            return {
                ...base,
                type: "S1" as const,
                sp: resolveSp(level, "HIT"),
                defense: value(blackboard, "def"),
                burn: value(blackboard, "ep_damage_ratio"),
                taunt: value(blackboard, "taunt_level"),
            };

        case "skchr_yu_2":
            if (range === null) {
                throw new TypeError("Yu S2 requires the opening range");
            }

            return {
                ...base,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                attack: value(blackboard, "atk"),
                block: value(blackboard, "block_cnt"),
                scale: value(blackboard, "atk_scale"),
                range,
            };

        case "skchr_yu_3":
            return {
                ...base,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                burn: value(blackboard, "ep_damage_ratio"),
                probability: value(blackboard, "prob"),
            };

        default:
            throw new TypeError(`unsupported Yu skill ${id}`);
    }
}

function resolveAmplification(
    module: ModuleStage | null,
    configuration: Configuration,
    key: "20" | "21",
) {
    if (module === null || module.level === 1) {
        return null;
    }

    const modes = key === "20" ? [3] : [0, 1, 2];

    for (const part of selectParts(module, "TALENT", "OPERATOR")) {
        const bundle = record(part.addOrOverrideTalentDataBundle, "Yu talent bundle");

        for (const item of denseArray(bundle.candidates, "Yu talents")) {
            const candidate = record(item, "Yu talent");
            if (candidate.prefabKey !== key) {
                continue;
            }

            const valid = denseArray(candidate.validModeIndices, "Yu talent modes");
            if (
                valid.length !== modes.length ||
                !modes.every((mode) => valid.includes(mode)) ||
                candidate.requiredPotentialRank !== 0 ||
                !isUnlocked(parseUnlock(candidate.unlockCondition), configuration)
            ) {
                throw new TypeError("unsupported Yu module talent binding");
            }

            const board = parseBlackboard(candidate.blackboard, "Yu amplification", {
                allowEmptyKeys: false,
                allowMissingValueStr: false,
            });

            return { count: value(board, "cnt"), scale: value(board, "damage_scale") };
        }
    }

    throw new TypeError(`missing Yu module talent ${key}`);
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_yu"]);
    const first = talents.find((entry) => entry.key === "1")?.blackboard;
    const second = talents.find((entry) => entry.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        blockedElementalScale: module === null ? 1 : value(trait, "ep_damage_scale"),
        hospitality:
            first === undefined
                ? null
                : {
                      shelter: value(first, "damage_resistance"),
                      burn: value(first, "yu_t_1[enemy].ep_damage_ratio"),
                      scale: value(first, "yu_t_1[enemy].atk_scale"),
                      intervalTicks: secondsToTicks(value(first, "yu_t_1[enemy].interval")),
                  },
        recovery:
            second === undefined
                ? null
                : {
                      count: value(second, "cnt"),
                      hp: value(second, "hp_recovery_per_sec_by_max_hp_ratio"),
                      ep: value(second, "ep_heal_ratio"),
                      intervalTicks: secondsToTicks(value(second, "interval")),
                  },
        personal: resolveAmplification(module, configuration, "21"),
        shared: resolveAmplification(module, configuration, "20"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
