import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4031_liesel";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;
    const base = { id, sp: resolveSp(level, "TIME"), cost, scale: value(blackboard, "atk_scale") };

    switch (id) {
        case "skchr_liesel_1":
            return { ...base, type: "S1" as const };

        case "skchr_liesel_2":
            return {
                ...base,
                type: "S2" as const,
                dotScale: value(blackboard, "liesel_s_2[dot].atk_scale"),
                dotTicks: secondsToTicks(value(blackboard, "liesel_s_2[dot].duration")),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_liesel"],
    );
    const talent = talents.find((candidate) => candidate.key === "0");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        talent:
            talent === undefined
                ? null
                : {
                      scale: value(talent.blackboard, "damage_scale"),
                      minimumTargets: value(talent.blackboard, "min_target_cnt"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
