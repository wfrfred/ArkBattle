import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_341_sntlla";

function resolveSkill({ id, level }: SelectedSkill) {
    const { range, blackboard, cost, duration } = level;
    const base = {
        sp: resolveSp(level, "TIME"),
        cost,
        durationTicks: secondsToTicks(duration),
    };

    switch (id) {
        case "skcom_quickattack[3]":
            return {
                ...base,
                id,
                type: "S1" as const,
                attack: value(blackboard, "atk"),
                speed: value(blackboard, "attack_speed"),
            };

        case "skchr_sntlla_2":
            if (range === null) {
                throw new TypeError("Santalla S2 requires a range");
            }

            return {
                ...base,
                id,
                type: "S2" as const,
                range,
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                coldTicks: secondsToTicks(value(blackboard, "attack@cold")),
                scale: value(blackboard, "attack@atk_scale"),
            };

        default:
            throw new RangeError(`unsupported Santalla skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_sntlla"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");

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
                      delayTicks: secondsToTicks(value(talent.blackboard, "interval")),
                      attack: value(talent.blackboard, "atk"),
                      resistance: -value(talent.blackboard, "one_minus_status_resistance"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
