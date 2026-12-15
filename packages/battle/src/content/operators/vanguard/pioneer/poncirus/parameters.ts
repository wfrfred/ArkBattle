import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_488_buildr";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME"), dp: value(blackboard, "cost") };

    switch (id) {
        case "skcom_charge_cost[3]":
            return { ...base, type: "S1" as const };

        case "skchr_buildr_2":
            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                permanentAttack: value(blackboard, "buildr_s_2[b].atk"),
                permanentDefense: value(blackboard, "buildr_s_2[b].def"),
                additionalDp: value(blackboard, "buildr_s_2[b].cost"),
                intervalTicks: secondsToTicks(value(blackboard, "buildr_s_2[b].interval")),
            };

        default:
            throw new TypeError(`unsupported Poncirus skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_buildr"]);
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        module:
            module === null ? null : { attack: value(trait, "atk"), defense: value(trait, "def") },
        talent:
            talent === undefined
                ? null
                : {
                      waitTicks: secondsToTicks(value(talent.blackboard, "interval")),
                      maxHp: value(talent.blackboard, "max_hp"),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
