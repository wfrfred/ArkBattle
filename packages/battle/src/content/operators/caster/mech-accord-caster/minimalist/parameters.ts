import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

import { resolveStacks } from "../drone.js";

export const operatorId = "char_4054_malist";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        position,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_malist"]);
    const talent = talents.find((entry) => entry.key === "1");
    const { blackboard, cost, duration } = level;
    const base = { cost, sp: resolveSp(level, "TIME") };
    if (id !== "skcom_quickattack[3]" && id !== "skchr_malist_2") {
        throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        talent:
            talent === undefined
                ? null
                : {
                      chance: value(talent.blackboard, "prob"),
                      scale: value(talent.blackboard, "atk_scale"),
                  },
        skill:
            id === "skcom_quickattack[3]"
                ? ({
                      ...base,
                      id,
                      type: "S1",
                      attackBonus: value(blackboard, "atk"),
                      attackSpeed: value(blackboard, "attack_speed"),
                      durationTicks: secondsToTicks(duration),
                  } as const)
                : { ...base, id, type: "S2" as const, scale: value(blackboard, "atk_scale") },
        ...resolveStacks(trait),
    };
}

export type Parameters = ReturnType<typeof resolve>;
