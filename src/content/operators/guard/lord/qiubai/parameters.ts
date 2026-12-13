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

export const operatorId = "char_4082_qiubai";

const moduleX = "uniequip_002_qiubai";
const moduleY = "uniequip_003_qiubai";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, range, blackboard, duration } = level;
    if (id === "skchr_qiubai_1") {
        return {
            type: "S1" as const,
            id,
            cost,
            sp: resolveSp(level, "ACTION"),
            splashScale: value(blackboard, "aoe_scale"),
            bindTicks: secondsToTicks(value(blackboard, "duration")),
        };
    }

    if (range === null) {
        throw new TypeError("Qiubai sword skill requires a range");
    }

    const base = {
        id,
        cost,
        range,
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };

    switch (id) {
        case "skchr_qiubai_2":
            return {
                ...base,
                type: "S2" as const,
                sp: resolveSp(level, "ACTION"),
                openingScale: value(blackboard, "sword_begin_atk_scale"),
                closingScale: value(blackboard, "sword_end_atk_scale"),
                closingTicks: secondsToTicks(value(blackboard, "sword_end_duration")),
            };

        case "skchr_qiubai_3":
            return {
                ...base,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                speed: value(blackboard, "attack_speed"),
                limit: value(blackboard, "max_stack_cnt"),
                talentScale: blackboard.find((entry) => entry.key === "talent_scale")?.value ?? 1,
            };

        default:
            throw new TypeError(`unsupported Qiubai skill ${id}`);
    }
}

function resolveContactSpeed(module: ModuleStage | null, configuration: Configuration) {
    if (configuration.module?.id !== moduleY) {
        return null;
    }
    for (const part of selectParts(module, "TALENT", "OPERATOR")) {
        const bundle = record(part.addOrOverrideTalentDataBundle, "Qiubai talent bundle");

        for (const item of denseArray(bundle.candidates, "Qiubai talents")) {
            const candidate = record(item, "Qiubai talent");
            if (candidate.prefabKey !== "-1") {
                continue;
            }

            const modes = denseArray(candidate.validModeIndices, "Qiubai aura modes");
            if (
                ![0, 1, 2].every((mode) => modes.includes(mode)) ||
                candidate.requiredPotentialRank !== 0 ||
                !isUnlocked(parseUnlock(candidate.unlockCondition), configuration)
            ) {
                throw new TypeError("unsupported Qiubai aura binding");
            }

            const board = parseBlackboard(candidate.blackboard, "Qiubai aura", {
                allowEmptyKeys: false,
                allowMissingValueStr: false,
            });

            return { count: value(board, "cnt"), speed: value(board, "attack_speed") };
        }
    }

    throw new TypeError("missing Qiubai aura talent");
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, trait, talents, module } =
        resolveStandard(operatorId, configuration, tables, [moduleX, moduleY]);
    const gap = talents.find((entry) => entry.key === "1")?.blackboard;
    const bind = talents.find((entry) => entry.key === "2")?.blackboard;
    const equipment = configuration.module;
    const upgradedX = equipment?.id === moduleX && equipment.level >= 2;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        rangedScale: value(trait, "atk_scale"),
        artsScale: equipment?.id === moduleX ? value(trait, "atk_scale_m") : 0,
        contactSpeed: resolveContactSpeed(module, configuration),
        gap:
            gap === undefined
                ? null
                : {
                      scale: value(gap, upgradedX ? "atk_scale_t" : "atk_scale"),
                      dualScale: upgradedX ? value(gap, "value") : 1,
                  },
        bind:
            bind === undefined
                ? null
                : {
                      chance: value(bind, "prob"),
                      durationTicks: secondsToTicks(value(bind, "duration")),
                      firstTicks:
                          equipment?.id === moduleY && equipment.level >= 2
                              ? secondsToTicks(value(bind, "duration_advanced"))
                              : null,
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
