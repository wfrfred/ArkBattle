import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_199_yak";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_yak"],
    );
    const { id, level } = skill;
    const { blackboard, cost, duration } = level;
    if (id !== "skchr_yak_1" && id !== "skchr_yak_2") {
        throw new TypeError(`unsupported Matterhorn skill ${id}`);
    }

    const talent = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        resistanceBonus: talent === undefined ? 0 : value(talent.blackboard, "magic_resistance"),
        skill: {
            id,
            sp: resolveSp(level, "TIME"),
            cost,
            durationTicks: secondsToTicks(duration),
            maxHpBonus: value(blackboard, "max_hp"),
            ...(id === "skchr_yak_1"
                ? {
                      type: "S1" as const,
                      recoverySpeed: value(blackboard, "hp_recovery_per_sec"),
                  }
                : {
                      type: "S2" as const,
                      defense: value(blackboard, "def"),
                      resistance: value(blackboard, "magic_resistance"),
                  }),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
