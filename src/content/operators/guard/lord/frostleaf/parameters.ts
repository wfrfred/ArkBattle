import { secondsToTicks } from "../../../../../core/tick.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_193_frostl";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = {
        id,
        sp: resolveSp(level, "TIME"),
        cost,
        moveSpeed: value(blackboard, "move_speed"),
    };

    switch (id) {
        case "skchr_frostl_1":
            return {
                ...base,
                type: "S1" as const,
                attackScale: value(blackboard, "atk_scale"),
                debuffTicks: secondsToTicks(value(blackboard, "duration")),
            };

        case "skchr_frostl_2":
            return {
                ...base,
                type: "S2" as const,
                speed: value(blackboard, "attack_speed"),
                durationTicks: secondsToTicks(duration),
                debuffTicks: secondsToTicks(value(blackboard, "debuff")),
                bindChance: value(blackboard, "prob"),
            };

        default:
            throw new TypeError(`unsupported Frostleaf skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_frostl"]);
    const cover = talents.find((entry) => entry.key === "1");
    const cold = talents.find((entry) => entry.key === "10");

    return {
        attributes,
        groupTags,
        position,
        range,
        rangeOverride: cover === undefined ? null : parseRange(tables.ranges, cover.rangeId),
        baseAttackTimeDelta: cover === undefined ? 0 : value(cover.blackboard, "base_attack_time"),
        rangedScale: value(trait, "atk_scale"),
        artsScale: module === null ? 0 : value(trait, "atk_scale_m"),
        cold:
            cold === undefined
                ? null
                : {
                      chance: value(cold.blackboard, "prob"),
                      durationTicks: secondsToTicks(value(cold.blackboard, "cold")),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
