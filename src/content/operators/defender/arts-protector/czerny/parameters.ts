import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4047_pianst";

function resolveSkill({ id, level }: SelectedSkill, tables: Tables) {
    const { blackboard, cost, duration } = level;
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
    };

    switch (id) {
        case "skchr_pianst_1":
            return {
                ...base,
                type: "S1" as const,
                attack: value(blackboard, "atk"),
                resistance: value(blackboard, "magic_resistance"),
            };

        case "skchr_pianst_2":
            return {
                ...base,
                type: "S2" as const,
                maxHp: value(blackboard, "max_hp"),
                attackPerHit: value(blackboard, "atk"),
                maxStacks: value(blackboard, "max_stack_cnt"),
                finalScale: value(blackboard, "atk_scale"),
                finalDelay: secondsToTicks(value(blackboard, "interval")),
                finalRange: parseRange(tables.ranges, "x-1"),
                taunt: value(blackboard, "taunt_level"),
            };

        default:
            throw new TypeError(`unsupported Czerny skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_pianst"]);
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        moduleScale: module === null ? undefined : value(trait, "atk_scale"),
        talent:
            talent === undefined
                ? null
                : {
                      resistance: value(talent.blackboard, "magic_resistance"),
                      reflectScale: value(talent.blackboard, "atk_scale"),
                  },
        skill: resolveSkill(skill, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;
