import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_416_zumama";

const moduleY = "uniequip_003_zumama";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, attack: value(blackboard, "atk") };

    switch (id) {
        case "skchr_zumama_1":
            return {
                ...base,
                type: "S1" as const,
                sp: resolveSp(level, null),
                defense: value(blackboard, "def"),
            };

        case "skchr_zumama_2":
            return {
                ...base,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
            };

        case "skchr_zumama_3":
            return {
                ...base,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                defense: value(blackboard, "def"),
                block: value(blackboard, "block_cnt"),
                recovery: value(blackboard, "hp_recovery_per_sec_by_max_hp_ratio"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        default:
            throw new TypeError(`unsupported Eunectes skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, [
            "uniequip_002_zumama",
            moduleY,
            "uniequip_004_zumama",
        ]);
    const bravery = talents.find((entry) => entry.key === "1")?.blackboard;
    const recovery = talents.find((entry) => entry.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        nonblockingRecovery: module === null ? null : value(trait, "sp_recover_ratio"),
        blockingBonus:
            configuration.module?.id === moduleY
                ? { attack: value(trait, "atk"), defense: value(trait, "def") }
                : null,
        bravery:
            bravery === undefined
                ? null
                : {
                      threshold: value(bravery, "hp_ratio"),
                      shelter: value(bravery, "damage_resistance"),
                      scale: value(bravery, "atk_scale"),
                  },
        recovery: recovery === undefined ? 0 : value(recovery, "sp_recovery_per_sec"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
