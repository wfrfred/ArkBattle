import { secondsToTicks } from "../../../../../core/tick.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_194_leto";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_leto"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const module = talents.find((entry) => entry.key === "10");
    const { blackboard, cost, duration } = skill.level;

    const baseSkill = {
        sp: resolveSp(skill.level, "TIME"),
        cost,
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };

    function resolveSkill() {
        switch (skill.id) {
            case "skcom_quickattack[3]":
                return {
                    ...baseSkill,
                    id: skill.id,
                    type: "S1" as const,
                    speed: value(blackboard, "attack_speed"),
                };

            case "skchr_leto_2":
                return {
                    ...baseSkill,
                    id: skill.id,
                    type: "S2" as const,
                    count: value(blackboard, "attack@max_target"),
                };

            default:
                throw new TypeError(`unsupported Leto skill ${skill.id}`);
        }
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        rangedScale: value(trait, "atk_scale"),
        talentSpeed: talent === undefined ? 0 : value(talent.blackboard, "attack_speed"),
        module:
            module === undefined
                ? null
                : {
                      range: parseRange(tables.ranges, "3-12"),
                      count: value(module.blackboard, "cnt"),
                      speed: value(module.blackboard, "attack_speed"),
                  },
        skill: resolveSkill(),
    };
}

export type Parameters = ReturnType<typeof resolve>;
