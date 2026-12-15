import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4203_kichi";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const common = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
        attack: value(blackboard, "atk"),
    };

    switch (id) {
        case "skchr_kichi_1":
            return {
                ...common,
                type: "S1" as const,
                maxStacks: value(blackboard, "max_stack_cnt"),
            };

        case "skchr_kichi_2":
            return {
                ...common,
                type: "S2" as const,
                sluggishTicks: secondsToTicks(value(blackboard, "attack@sluggish")),
                bindTicks: secondsToTicks(value(blackboard, "attack@unmoveable")),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, trait, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_kichi"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");

    return {
        attributes,
        range,
        groupTags,
        position,
        trait: { range: parseRange(tables.ranges, "1-3"), scale: value(trait, "atk_scale") },
        talent:
            talent === undefined
                ? null
                : {
                      scale: value(talent.blackboard, "damage_scale"),
                      maxStacks: value(talent.blackboard, "max_stack_cnt"),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
