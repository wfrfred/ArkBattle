import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_219_meteo";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, skill, talents, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_meteo"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    if (skill.id !== "skchr_meteo_1" && skill.id !== "skchr_meteo_2") {
        throw new TypeError(`unsupported skill ${skill.id} for ${operatorId}`);
    }

    const { blackboard, cost } = skill.level;
    const base = { id: skill.id, cost, scale: value(blackboard, "atk_scale") };

    return {
        attributes,
        range,
        groupTags,
        talent:
            talent === undefined
                ? null
                : {
                      attack: value(talent.blackboard, "atk"),
                      chance: value(talent.blackboard, "prob"),
                  },
        penetration: module === null ? 0 : value(trait, "def_penetrate_fixed"),
        skill:
            skill.id === "skchr_meteo_1"
                ? { ...base, type: "S1" as const, sp: resolveSp(skill.level, "ACTION") }
                : {
                      ...base,
                      type: "S2" as const,
                      sp: resolveSp(skill.level, "TIME"),
                      defense: value(blackboard, "def"),
                      debuffTicks: secondsToTicks(value(blackboard, "duration")),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
