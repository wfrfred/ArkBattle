import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { value } from "../../../common/parameters/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_140_whitew";

function resolveSkill({ id, level }: ReturnType<typeof resolveStandard>["skill"]) {
    const base = {
        id,
        sp: resolveSp(level, "ACTION"),
        cost: level.cost,
        attack: value(level.blackboard, "atk"),
    };

    switch (id) {
        case "skchr_whitew_1":
            return {
                ...base,
                type: "S1" as const,
                dodge: value(level.blackboard, "prob"),
            };

        case "skchr_whitew_2":
            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
            };

        default:
            throw new TypeError(`unsupported Lappland skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, talents, trait, module, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_whitew"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        range,
        groupTags,
        rangedScale: value(trait, "atk_scale"),
        artsScale: module === null ? 0 : value(trait, "atk_scale_m"),
        silenceTicks:
            talent === undefined ? 0 : secondsToTicks(value(talent.blackboard, "duration")),
        fragile:
            module === null || module.level < 2 || talent === undefined
                ? null
                : {
                      ratio: value(talent.blackboard, "damage_scale") - 1,
                      durationTicks: secondsToTicks(value(talent.blackboard, "weak[limit]")),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
