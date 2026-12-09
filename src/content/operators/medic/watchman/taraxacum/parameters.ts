import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4222_taraxa";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard } = level;
    const common = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
    };

    switch (id) {
        case "skchr_taraxa_1":
            return {
                ...common,
                type: "S1" as const,
                intervalScale: value(blackboard, "attack@base_attack_time"),
                healingScale: value(blackboard, "attack@heal_scale"),
            };

        case "skchr_taraxa_2": {
            const splashCount = value(blackboard, "attack@splash_num");
            assertPositiveSafeInteger(splashCount, "splash target count");

            return {
                ...common,
                type: "S2" as const,
                attackBonus: value(blackboard, "attack@atk"),
                healingScale: value(blackboard, "attack@heal_scale"),
                splashScale: value(blackboard, "attack@heal_scale_2"),
                splashCount,
            };
        }

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [],
    );
    const talent = talents.find((candidate) => candidate.key === "1");
    if (talent === undefined) {
        throw new RangeError("missing flight talent");
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        talent: {
            shelter: value(talent.blackboard, "damage_resistance"),
            capacity: value(talent.blackboard, "block_cnt"),
        },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
