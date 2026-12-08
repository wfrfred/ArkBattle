import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";

export const operatorId = "char_208_melan";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    if (configuration.skillIndex !== 0) {
        throw new TypeError("Melantha content requires her first skill");
    }

    const {
        attributes,
        groupTags,
        position,
        range,
        skill: { id, level },
        talents,
    } = resolveStandard(operatorId, configuration, tables, []);
    const { blackboard, cost, duration } = level;

    if (id !== "skcom_atk_up[1]") {
        throw new TypeError(`unsupported Melantha skill ${id}`);
    }
    if (duration === -1) {
        throw new TypeError("Melantha's first skill requires a finite duration");
    }

    const talent = talents.find((talent) => talent.key === "1");

    return {
        groupTags,
        position,
        attributes,
        attack: { range },
        s1: {
            id,
            cost,
            durationTicks: secondsToTicks(duration, "skill duration"),
            sp: resolveSp(level, "TIME"),
            attackBonus: value(blackboard, "atk"),
        },
        talentBonus: talent === undefined ? null : value(talent.blackboard, "atk"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
