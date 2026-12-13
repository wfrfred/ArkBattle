import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4098_vvana";

const deltaModule = "uniequip_002_vvana";
const yModule = "uniequip_003_vvana";

function resolveSkill({ id, level }: SelectedSkill, tables: Tables) {
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const read = (key: string) => value(level.blackboard, key);

    switch (id) {
        case "skchr_vvana_1":
            return {
                ...base,
                type: "S1" as const,
                scale: read("atk_scale"),
                range: parseRange(tables.ranges, "3-2"),
            };

        case "skchr_vvana_2":
            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                attack: read("atk"),
                defense: read("def"),
                block: read("block_cnt"),
                singleWeight: read("attack@prob_once"),
                doubleWeight: read("attack@prob_twice"),
                scale: read("attack@atk_scale_twice"),
                steal: read("attack@steal_atk_speed"),
                limit: read("attack@steal_atk_speed_max"),
            };

        case "skchr_vvana_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(level.duration),
                enhancedTicks: secondsToTicks(read("enhance_duration")),
                range: parseRange(tables.ranges, "3-2"),
                attack: read("atk"),
                defense: read("def"),
                resistance: read("magic_resistance"),
                intervalTicks: secondsToTicks(read("base_attack_time")),
                talentScale: read("talent_scale"),
            };

        default:
            throw new TypeError(`unsupported Viviana skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [deltaModule, yModule],
    );
    const candle = talents.find((talent) => talent.key === "1")?.blackboard;
    const shield = talents.find((talent) => talent.key === "2")?.blackboard;
    const { module } = configuration;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill, tables),
        candle:
            candle === undefined
                ? null
                : {
                      damage: value(candle, "damage_scale_m"),
                      reduction: value(candle, "damage_resistance_pm"),
                      scale: value(candle, "super_scale"),
                      burn: value(candle, "ep_damage_ratio_m"),
                  },
        shield:
            shield === undefined
                ? null
                : {
                      probability: value(shield, "prob"),
                      capacity:
                          module?.id === yModule && module.level >= 2
                              ? value(shield, "max_stack_cnt")
                              : null,
                  },
        burningDamage: module?.id === deltaModule ? value(trait, "ep_damage_ratio") : 0,
        fragile: module?.id === yModule ? value(trait, "damage_scale") - 1 : 0,
    };
}

export type Parameters = ReturnType<typeof resolve>;
