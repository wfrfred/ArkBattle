import { secondsToTicks } from "../../../../../core/tick.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_325_bison";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, module, skill } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_bison"]);
    const { id, level } = skill;
    const { cost, duration, blackboard, range: skillRange } = level;
    if (id !== "skcom_def_up[3]" && id !== "skchr_bison_2") {
        throw new TypeError(`unsupported Bison skill ${id}`);
    }

    if (id === "skchr_bison_2" && skillRange === null) {
        throw new TypeError("Bison formation requires range");
    }

    const talent = talents.find((candidate) => candidate.key === "1");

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
                      defense: value(talent.blackboard, "def"),
                      range: parseRange(tables.ranges, talent.rangeId),
                      allProfessions: module?.level === 3,
                  },
        skill: {
            sp: resolveSp(level, "TIME"),
            cost,
            durationTicks: secondsToTicks(duration),
            defense: value(blackboard, id === "skchr_bison_2" ? "bison_s_2[self].def" : "def"),
            ...(id === "skchr_bison_2"
                ? {
                      id,
                      type: "S2" as const,
                      formation: {
                          defense: value(blackboard, "bison_s_2[ally].def"),
                          taunt: value(blackboard, "bison_s_2[self].taunt_level"),
                          range: skillRange ?? [],
                      },
                  }
                : ({ id, type: "S1" } as const)),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
