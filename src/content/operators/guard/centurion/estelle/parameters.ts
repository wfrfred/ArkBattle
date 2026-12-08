import { secondsToTicks } from "../../../../../core/tick.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_127_estell";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_estell"],
    );
    const { id, level } = skill;
    const { blackboard, cost, duration } = level;
    if (id !== "skcom_atk_up[2]" && id !== "skchr_estell_2") {
        throw new TypeError(`unsupported Estelle skill ${id}`);
    }

    const base = {
        id,
        cost,
        durationTicks: secondsToTicks(duration),
        attackBonus: value(blackboard, "atk"),
    };
    const healing = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill:
            id === "skcom_atk_up[2]"
                ? { ...base, type: "S1" as const, sp: resolveSp(level, "TIME") }
                : { ...base, type: "S2" as const, sp: resolveSp(level, "HIT") },
        healing:
            healing === undefined
                ? null
                : {
                      range: parseRange(tables.ranges, healing.rangeId),
                      ratio: value(healing.blackboard, "hp_ratio"),
                  },
        protection:
            configuration.module === null
                ? null
                : {
                      threshold: value(trait, "hp_ratio"),
                      reduction: value(trait, "damage_resistance"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
