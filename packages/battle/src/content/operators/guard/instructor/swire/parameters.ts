import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_308_swire";

function resolveSkill({ id, level }: SelectedSkill) {
    const base = {
        id,
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
        talentScale: value(level.blackboard, "talent_scale"),
    };

    switch (id) {
        case "skchr_swire_1":
            if (level.range === null) {
                throw new TypeError("Swire S1 requires a talent range");
            }

            return {
                ...base,
                type: "S1" as const,
                sp: resolveSp(level, "TIME"),
                talentRange: level.range,
            };

        case "skchr_swire_2":
            return {
                ...base,
                type: "S2" as const,
                sp: resolveSp(level, "ACTION"),
                attack: value(level.blackboard, "atk"),
            };

        default:
            throw new TypeError(`unsupported Swire skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_swire"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    if (talent?.rangeId == null) {
        throw new TypeError("Swire requires a talent range");
    }

    const recovery = talents.find((entry) => entry.key === "10");

    return {
        attributes,
        range,
        groupTags,
        position,
        unblockedScale: value(trait, "atk_scale"),
        talent: {
            attack: value(talent.blackboard, "atk"),
            range: parseRange(tables.ranges, talent.rangeId),
        },
        moduleRecovery:
            recovery === undefined
                ? null
                : {
                      intervalTicks: secondsToTicks(value(recovery.blackboard, "interval")),
                      sp: value(recovery.blackboard, "sp"),
                      range: parseRange(tables.ranges, "x-4"),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
