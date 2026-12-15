import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTrait } from "../trait.js";

export const operatorId = "char_4042_lumen";

function resolveSkill({ id, level }: SelectedSkill, tables: Tables) {
    const { blackboard, cost } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_lumen_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "aura.heal_scale"),
                durationTicks: secondsToTicks(value(blackboard, "aura.projectile_life_time")),
                intervalTicks: secondsToTicks(value(blackboard, "aura.interval")),
                area: parseRange(tables.ranges, "x-4"),
            };

        case "skchr_lumen_2":
            return {
                ...base,
                type: "S2" as const,
                scale: value(blackboard, "heal_scale"),
                limit: value(blackboard, "max_target"),
            };

        case "skchr_lumen_3":
            return {
                ...base,
                type: "S3" as const,
                scale: value(blackboard, "heal_scale"),
                ammo: value(blackboard, "attack@trigger_time"),
                attack: value(blackboard, "atk"),
                speed: value(blackboard, "attack_speed"),
            };

        default:
            throw new RangeError(`unsupported Lumen skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_lumen", "uniequip_003_lumen"],
    );
    const wish = talents.find(({ key }) => key === "1")?.blackboard;
    const emergency = talents.find(({ key }) => key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        trait: resolveTrait(trait, tables),
        wish:
            wish === undefined
                ? null
                : {
                      threshold: value(wish, "hp_ratio"),
                      shortTicks: secondsToTicks(value(wish, "status_resistance[limit]")),
                      longTicks: secondsToTicks(
                          value(wish, "lumen_t_1[special].status_resistance[limit]"),
                      ),
                      ratio: -value(wish, "one_minus_status_resistance"),
                  },
        emergency:
            emergency === undefined
                ? null
                : {
                      scale: value(emergency, "heal_scale"),
                      cooldownTicks: secondsToTicks(value(emergency, "duration")),
                  },
        skill: resolveSkill(skill, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;
