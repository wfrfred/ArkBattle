import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_291_aglina";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_aglina", "uniequip_003_aglina", "uniequip_004_aglina"],
    );
    const field = talents.find((entry) => entry.key === "1");
    const job = talents.find((entry) => entry.key === "2");
    const recovery = talents.find((entry) => entry.key === "10");
    const local = talents.find((entry) => entry.key === "11");
    const base = {
        attributes,
        groupTags,
        position,
        range,
        slowTicks: secondsToTicks(value(trait, "sluggish")),
        speed: field === undefined ? 0 : value(field.blackboard, "attack_speed"),
        regeneration: job === undefined ? 0 : value(job.blackboard, "hp_recovery_per_sec"),
        recoverySpeed:
            recovery === undefined ? 0 : value(recovery.blackboard, "sp_recovery_per_sec"),
        localSpeed: local === undefined ? 0 : value(local.blackboard, "attack_speed"),
    };
    const { id, level } = skill;
    const common = { id, cost: level.cost, durationTicks: secondsToTicks(level.duration) };

    switch (id) {
        case "skchr_aglina_1":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S1" as const,
                    sp: resolveSp(level, "ACTION"),
                    attack: value(level.blackboard, "atk"),
                },
            };

        case "skchr_aglina_2":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    sp: resolveSp(level, "TIME"),
                    intervalScale: value(level.blackboard, "base_attack_time"),
                    damageScale: value(level.blackboard, "damage_scale"),
                },
            };

        case "skchr_aglina_3":
            if (level.range === null) {
                throw new TypeError("anti-gravity mode requires an attack range");
            }

            return {
                ...base,
                skill: {
                    ...common,
                    type: "S3" as const,
                    sp: resolveSp(level, "TIME"),
                    range: level.range,
                    attack: value(level.blackboard, "atk"),
                    maxTargets: value(level.blackboard, "attack@max_target"),
                },
            };

        default:
            throw new TypeError(`unsupported Angelina skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
