import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4211_snhunt";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;

    switch (id) {
        case "skchr_snhunt_1":
            return {
                id,
                cost,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
            };

        case "skchr_snhunt_2":
            return {
                id,
                cost,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                movingScale: value(blackboard, "atk_scale_1"),
                stillScale: value(blackboard, "atk_scale_2"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, skill, talents, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_snhunt"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        range,
        groupTags,
        magazine: {
            capacity: value(trait, "value"),
            extraOnEmpty: module === null ? 0 : value(trait, "extra_add"),
            scale: value(trait, "atk_scale"),
        },
        talent:
            talent === undefined
                ? null
                : {
                      scale: value(talent.blackboard, "atk_scale"),
                      coldTicks: secondsToTicks(value(talent.blackboard, "cold")),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
