import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_4165_ctrail";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [],
    );
    const turbulence = talents.find((talent) => talent.key === "1");
    const { id, level } = skill;
    if (level.range === null) {
        throw new TypeError("Cloudtrail flight skill requires range");
    }

    const common = {
        id,
        durationTicks: secondsToTicks(level.duration),
        attackBonus: value(level.blackboard, "atk"),
        range: level.range,
    };
    const base = {
        attributes,
        groupTags,
        position,
        range,
        groundDefense: turbulence === undefined ? 0 : value(turbulence.blackboard, "def"),
        airScale: turbulence === undefined ? 1 : value(turbulence.blackboard, "atk_scale"),
    };

    switch (id) {
        case "skchr_ctrail_1":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S1" as const,
                    sp: resolveSp(level, null),
                    dodge: value(level.blackboard, "prob"),
                },
            };

        case "skchr_ctrail_2":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    sp: resolveSp(level, "TIME"),
                    cost: level.cost,
                    groundLimit: value(level.blackboard, "attack@max_walk_target"),
                    totalLimit: value(level.blackboard, "attack@max_target"),
                    sluggishTicks: secondsToTicks(value(level.blackboard, "attack@sluggish")),
                },
            };

        default:
            throw new TypeError(`unsupported Cloudtrail skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
