import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_346_aosta";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, duration, cost } = level;
    const common = {
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };

    switch (id) {
        case "skcom_quickattack[3]":
            return { ...common, id, type: "S1" as const, speed: value(blackboard, "attack_speed") };

        case "skchr_aosta_2":
            return {
                ...common,
                id,
                type: "S2" as const,
                interval: value(blackboard, "base_attack_time"),
                bindTicks: secondsToTicks(value(blackboard, "attack@frozen_duration")),
                talentScale: value(blackboard, "talent_scale"),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, trait, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_aosta"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        trait: { range: parseRange(tables.ranges, "1-3"), scale: value(trait, "atk_scale") },
        talent:
            talent === undefined
                ? null
                : {
                      scale: value(talent.blackboard, "atk_scale"),
                      durationTicks: secondsToTicks(value(talent.blackboard, "duration")),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
