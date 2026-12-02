import { secondsToTicks } from "../../../../../core/tick.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_127_estell";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_estell"],
    );
    const { id, level } = skill;
    const { blackboard, trigger, sp, cost, duration } = level;
    if (id !== "skcom_atk_up[2]" && id !== "skchr_estell_2") {
        throw new TypeError(`unsupported Estelle skill ${id}`);
    }

    const healing = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        range,
        skill: {
            id,
            sp,
            trigger,
            cost,
            durationTicks: secondsToTicks(duration),
            attackBonus: value(blackboard, "atk"),
            healFree: id === "skchr_estell_2",
        },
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
