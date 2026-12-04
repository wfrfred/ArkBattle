import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_4207_branch";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    if (configuration.skillIndex !== 0) {
        throw new TypeError("Branch content requires her first skill");
    }

    const { attributes, groupTags, range, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [],
    );

    const { id, level } = skill;
    if (id !== "skchr_branch_1") {
        throw new TypeError(`unsupported Branch skill ${id}`);
    }

    const { blackboard, cost, duration } = level;
    const talent = talents.find((candidate) => candidate.key === "1");

    return {
        attributes,
        groupTags,
        range,
        recoveryRatio: talent === undefined ? null : value(talent.blackboard, "hp_ratio"),
        skill: {
            id,
            sp: resolveSp(level, "HIT"),
            cost,
            durationTicks: secondsToTicks(duration),
            defense: value(blackboard, "def"),
            resistanceRatio: -value(blackboard, "one_minus_status_resistance"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
