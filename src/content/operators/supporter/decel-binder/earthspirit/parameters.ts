import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_183_skgoat";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_skgoat"],
    );
    const talent = talents.find((talent) => talent.key === "1");
    const extension = talent === undefined ? 0 : value(talent.blackboard, "sluggish");
    const slow = value(trait, "sluggish");
    const base = {
        attributes,
        groupTags,
        position,
        range,
        slowTicks: secondsToTicks(slow + extension),
    };
    const { id, level } = skill;
    const common = {
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };
    if (id === "skcom_atk_up[2]") {
        return {
            ...base,
            skill: {
                ...common,
                id,
                type: "S1",
                attackBonus: value(level.blackboard, "atk"),
            } as const,
        };
    }
    if (id !== "skchr_skgoat_2") {
        throw new TypeError("unknown Earthspirit skill");
    }

    return {
        ...base,
        skill: {
            ...common,
            id,
            type: "S2" as const,
            interval: secondsToTicks(value(level.blackboard, "interval")),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
