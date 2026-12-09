import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4177_brigid";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const common = { id, cost, sp: resolveSp(level, "ACTION") };

    switch (id) {
        case "skchr_brigid_1":
            return {
                ...common,
                type: "S1" as const,
                scale: value(blackboard, "atk_scale"),
                times: value(blackboard, "times"),
            };

        case "skchr_brigid_2":
            return {
                ...common,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                cutInterval: value(blackboard, "attack@interval") * TICKS_PER_SECOND,
                cutTicks: secondsToTicks(value(blackboard, "attack@cut_duration")),
                sluggishTicks: secondsToTicks(value(blackboard, "attack@sluggish")),
                pauseTicks: secondsToTicks(value(blackboard, "attack@projectile_delay_time")),
                cutScale: value(blackboard, "attack@cut_scale"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_brigid"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const module = talents.find((entry) => entry.key === "10");

    return {
        attributes,
        range,
        groupTags,
        position,
        talent:
            talent === undefined
                ? null
                : {
                      count: value(talent.blackboard, "trigger_damage_count"),
                      chance: value(talent.blackboard, "prob"),
                      attack: talent.blackboard.some((entry) => entry.key === "atk")
                          ? value(talent.blackboard, "atk")
                          : 0,
                  },
        closeRange:
            module === undefined
                ? null
                : {
                      range: parseRange(tables.ranges, "x-4"),
                      scale: value(module.blackboard, "atk_scale"),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
