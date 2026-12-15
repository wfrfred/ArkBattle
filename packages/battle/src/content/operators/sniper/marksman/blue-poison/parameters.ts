import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_129_bluep";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;

    switch (id) {
        case "skchr_bluep_1":
            return {
                id,
                cost,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
            };

        case "skchr_bluep_2": {
            const times = value(blackboard, "attack@times");
            if (times !== 1 && times !== 2) {
                throw new RangeError(`unsupported S2 attack count ${times} for ${operatorId}`);
            }

            return {
                id,
                cost,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                attack: value(blackboard, "atk"),
                times,
                durationTicks: secondsToTicks(duration),
            };
        }

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_bluep"],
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
                      damage: value(talent.blackboard, "poison_damage"),
                      durationTicks: secondsToTicks(value(talent.blackboard, "duration")),
                  },
        groundSpeed: module === undefined ? 0 : value(module.blackboard, "attack_speed"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
