import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_195_glassb";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_glassb"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const skillSpeed = "glassb_e_t_1[skill].attack_speed";
    const base = {
        attributes,
        groupTags,
        position,
        range,
        slowTicks: secondsToTicks(value(trait, "sluggish")),
        talent:
            talent === undefined
                ? null
                : {
                      defense: value(talent.blackboard, "def"),
                      speed: value(talent.blackboard, "attack_speed"),
                      skillSpeed: talent.blackboard.some((entry) => entry.key === skillSpeed)
                          ? value(talent.blackboard, skillSpeed)
                          : 0,
                  },
    };
    const { id, level } = skill;
    const common = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };

    switch (id) {
        case "skchr_glassb_1":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S1" as const,
                    intervalDeltaTicks:
                        value(level.blackboard, "base_attack_time") * TICKS_PER_SECOND,
                },
            };

        case "skchr_glassb_2":
            if (level.range === null) {
                throw new TypeError("literary storm requires its own attack range");
            }

            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    range: level.range,
                    attack: value(level.blackboard, "atk"),
                    maxTargets: value(level.blackboard, "attack@max_target"),
                },
            };

        default:
            throw new TypeError(`unsupported Istina skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
