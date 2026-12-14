import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_150_snakek";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, module, skill } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_snakek"]);
    const { id, level } = skill;
    const { cost, duration, blackboard } = level;
    if (id !== "skcom_def_up[2]" && id !== "skchr_snakek_2") {
        throw new TypeError(`unsupported Cuora skill ${id}`);
    }

    const talent = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        blockedDefense: module === null ? 0 : value(trait, "def"),
        defenseSpecialization: talent === undefined ? 0 : value(talent.blackboard, "def"),
        skill: {
            sp: resolveSp(level, "TIME"),
            cost,
            durationTicks: secondsToTicks(duration),
            defense: value(blackboard, "def"),
            ...(id === "skchr_snakek_2"
                ? {
                      id,
                      type: "S2" as const,
                      shell: {
                          blockCapacity: value(blackboard, "block_cnt"),
                          recoveryRatio: value(blackboard, "hp_recovery_per_sec_by_max_hp_ratio"),
                      },
                  }
                : ({ id, type: "S1" } as const)),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
