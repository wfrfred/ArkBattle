import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_381_bubble";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, module, skill } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_bubble"]);
    const { id, level } = skill;
    const { cost, duration, blackboard } = level;
    if (id !== "skcom_def_up[2]" && id !== "skchr_bubble_2") {
        throw new TypeError(`unsupported Bubble skill ${id}`);
    }

    const talent = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        blockedDefense: module === null ? 0 : value(trait, "def"),
        talent:
            talent === undefined
                ? null
                : {
                      attackReduction: value(talent.blackboard, "atk"),
                      durationTicks: secondsToTicks(value(talent.blackboard, "duration")),
                  },
        skill: {
            sp: resolveSp(level, "TIME"),
            cost,
            durationTicks: secondsToTicks(duration),
            defense: value(blackboard, "def"),
            ...(id === "skchr_bubble_2"
                ? {
                      id,
                      type: "S2" as const,
                      reflect: {
                          taunt: value(blackboard, "taunt_level"),
                          scale: value(blackboard, "atk_scale"),
                      },
                  }
                : ({ id, type: "S1" } as const)),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
