import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Talent } from "../../../common/parameters/talent.js";

export const operatorId = "char_4137_udflow";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };

    switch (id) {
        case "skchr_udflow_1":
            return { ...base, type: "S1" as const, defense: value(blackboard, "def") };

        case "skchr_udflow_2": {
            if (level.range === null) {
                throw new TypeError("Underflow S2 requires a skill range");
            }

            const maxTargets = value(blackboard, "attack@max_target");
            assertPositiveSafeInteger(maxTargets, "Underflow S2 maximum target count");

            return {
                ...base,
                type: "S2" as const,
                range: level.range,
                speed: value(blackboard, "attack_speed"),
                maxTargets,
                sluggishTicks: secondsToTicks(value(blackboard, "attack@sluggish")),
            };
        }

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

function resolveTalent(talent: Talent | undefined) {
    if (talent === undefined) {
        return null;
    }

    const intervalTicks = secondsToTicks(value(talent.blackboard, "interval"));
    assertPositiveSafeInteger(intervalTicks, "Underflow poison interval");

    return {
        power: value(talent.blackboard, "damage"),
        seamonsterPower: value(talent.blackboard, "damage_seamonster"),
        durationTicks: secondsToTicks(value(talent.blackboard, "duration")),
        intervalTicks,
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_udflow"],
    );

    return {
        attributes,
        range,
        groupTags,
        position,
        reveal: talents.some((entry) => entry.key === "10"),
        talent: resolveTalent(talents.find((entry) => entry.key === "1")),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
