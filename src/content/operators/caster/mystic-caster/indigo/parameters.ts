import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_469_indigo";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_indigo"]);
    const { cost, sp, trigger, duration, blackboard } = level;
    const talent = talents.find((talent) => talent.key === "1");
    const base = { id, cost, sp, trigger, durationTicks: secondsToTicks(duration) };

    function skill() {
        const interval = value(blackboard, "base_attack_time");
        if (id === "skchr_indigo_1" && level.range !== null) {
            return {
                ...base,
                type: "LIGHTHOUSE" as const,
                range: level.range,
                intervalScale: 1 + interval,
                attackScale: value(blackboard, "attack@atk_scale"),
            };
        }
        if (id !== "skchr_indigo_2") {
            throw new TypeError("unsupported Indigo skill");
        }

        return {
            ...base,
            type: "LABYRINTH" as const,
            intervalScale: interval,
            chanceScale: value(blackboard, "talent_scale"),
            damageScale: value(blackboard, "indigo_s_2[damage].atk_scale"),
            damageInterval: secondsToTicks(value(blackboard, "indigo_s_2[damage].interval")),
        };
    }

    return {
        attributes,
        groupTags,
        range,
        skill: skill(),
        maxEnergy: value(trait, "times"),
        talent:
            talent === undefined
                ? null
                : {
                      chance: value(talent.blackboard, "prob"),
                      durationTicks: secondsToTicks(value(talent.blackboard, "duration")),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
