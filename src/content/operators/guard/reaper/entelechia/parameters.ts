import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4010_etlchi";

const yModule = "uniequip_003_etlchi";

function resolveSkill({ id, level }: SelectedSkill, tables: Tables) {
    const { cost, duration, range, blackboard } = level;
    const read = (key: string) => value(blackboard, key);

    switch (id) {
        case "skchr_etlchi_1":
            return {
                id,
                type: "S1" as const,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: read("atk_scale"),
            };

        case "skchr_etlchi_2":
            return {
                id,
                type: "S2" as const,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                intervalTicks: secondsToTicks(read("interval")),
                scale: read("atk_scale"),
                range: parseRange(tables.ranges, "x-4"),
            };

        case "skchr_etlchi_3":
            if (range === null) {
                throw new TypeError("Entelechia S3 requires attack range");
            }

            return {
                id,
                type: "S3" as const,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                attack: read("atk"),
                speed: read("attack_speed"),
                range,
                count: read("attack@max_target"),
                hpScale: read("attack@max_hp_scale"),
                defenseScale: read("attack@def_scale"),
                resistanceScale: read("attack@magic_resistance_scale"),
            };

        default:
            throw new TypeError(`unsupported Entelechia skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_etlchi", yModule],
    );
    const first = talents.find((t) => t.key === "1")?.blackboard;
    const second = talents.find((t) => t.key === "2")?.blackboard;
    const y = configuration.module?.id === yModule ? configuration.module.level : null;

    return {
        attributes,
        groupTags,
        position,
        range,
        healing: value(trait, "value"),
        rangeSpeed:
            y === null ? null : { count: value(trait, "cnt"), speed: value(trait, "attack_speed") },
        extraction:
            first === undefined
                ? null
                : {
                      amount: value(first, "attack@steal_hp"),
                      limit: value(first, "attack@steal_hp_max"),
                      power: value(first, "magic_value"),
                      intervalTicks: secondsToTicks(value(first, "interval")),
                      durationTicks: secondsToTicks(value(first, "dot_duration")),
                      recoveryRatio:
                          y !== null && y >= 2
                              ? value(first, "hp_recovery_per_sec_by_max_hp_ratio")
                              : null,
                  },
        replenishment:
            second === undefined
                ? null
                : {
                      threshold: value(second, "hp_ratio"),
                      healing: value(second, "etlchi_t_2[heal].hp_ratio"),
                      reduction: value(second, "damage_resistance"),
                  },
        skill: resolveSkill(skill, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;
