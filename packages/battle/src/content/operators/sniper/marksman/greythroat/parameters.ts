import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_367_swllow";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_swllow"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const module = talents.find((entry) => entry.key === "10");
    if (skill.id !== "skchr_swllow_1" && skill.id !== "skchr_swllow_2") {
        throw new TypeError(`unsupported skill ${skill.id} for ${operatorId}`);
    }

    const { blackboard, cost, duration } = skill.level;
    const base = { id: skill.id, cost };

    return {
        attributes,
        range,
        groupTags,
        position,
        talent:
            talent === undefined
                ? null
                : {
                      speed: value(talent.blackboard, "attack_speed"),
                      chance: value(talent.blackboard, "prob"),
                      scale: value(talent.blackboard, "atk_scale"),
                  },
        groundSpeed: module === undefined ? 0 : value(module.blackboard, "attack_speed"),
        skill:
            skill.id === "skchr_swllow_1"
                ? {
                      ...base,
                      type: "S1" as const,
                      sp: resolveSp(skill.level, "TIME"),
                      scale: value(blackboard, "atk_scale"),
                  }
                : {
                      ...base,
                      type: "S2" as const,
                      sp: resolveSp(skill.level, "ACTION"),
                      attack: value(blackboard, "atk"),
                      durationTicks: secondsToTicks(duration),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
