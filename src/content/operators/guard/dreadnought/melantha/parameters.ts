import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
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
        range,
        skill: { id, level },
        talents,
    } = resolveStandard(operatorId, configuration, tables, []);
    const { blackboard, cost, duration, durationType } = level;
    if (durationType !== "NONE") {
        throw new TypeError("Melantha content does not support AMMO skills");
    }

    const attackBonus = blackboard.find((entry) => entry.key === "atk")?.value;
    if (attackBonus === undefined || duration === -1) {
        throw new TypeError("Melantha's first skill requires an attack bonus and a duration");
    }

    const talentBonus =
        talents
            .find((talent) => talent.key === "1")
            ?.blackboard.find((entry) => entry.key === "atk")?.value ?? null;

    return {
        groupTags,
        attributes,
        attack: { range },
        s1: {
            id,
            cost,
            durationTicks: secondsToTicks(duration, "skill duration"),
            sp: resolveSp(level, "TIME"),
            attackBonus,
        },
        talentBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;
