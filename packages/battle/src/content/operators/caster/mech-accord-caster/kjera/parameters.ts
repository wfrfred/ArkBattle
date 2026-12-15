import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

import { resolveStacks } from "../drone.js";

export const operatorId = "char_4013_kjera";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        position,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_kjera"]);
    const { cost, duration, blackboard } = level;
    const talent = talents.find((talent) => talent.key === "1");
    const base = {
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attackBonus: value(blackboard, "atk"),
    };

    function skill() {
        if (id === "skcom_atk_up[3]") {
            return { ...base, id, type: "S1" } as const;
        }
        if (id !== "skchr_kjera_2" || value(blackboard, "attack@cnt") !== 1) {
            throw new TypeError("unsupported Kjera skill");
        }

        return {
            ...base,
            id,
            type: "S2" as const,
            coldChance: value(blackboard, "attack@prob"),
            coldTicks: secondsToTicks(value(blackboard, "attack@cold")),
        };
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: skill(),
        talent:
            talent === undefined
                ? null
                : {
                      attackBonus: value(talent.blackboard, "atk"),
                      highAttackBonus: value(talent.blackboard, "kjera_t_1[high].atk"),
                      lowlandCount: value(talent.blackboard, "cnt"),
                  },
        ...resolveStacks(trait),
    };
}

export type Parameters = ReturnType<typeof resolve>;
