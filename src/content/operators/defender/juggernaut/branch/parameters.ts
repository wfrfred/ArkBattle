import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_4207_branch";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, skill, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_branch"],
    );

    const { id, level } = skill;
    const { blackboard, cost, duration } = level;
    const talent = talents.find((candidate) => candidate.key === "1");
    const skillDefense = talents.find((candidate) => candidate.key === "10_root");
    const common = {
        id,
        cost,
        durationTicks: secondsToTicks(duration),
        defense: value(blackboard, "def"),
    };

    return {
        attributes,
        groupTags,
        range,
        recoveryRatio: talent === undefined ? null : value(talent.blackboard, "hp_ratio"),
        moduleDefense: skillDefense === undefined ? null : value(skillDefense.blackboard, "def"),
        blockedDamageScale: module === null ? 1 : value(trait, "damage_scale"),
        skill:
            id === "skchr_branch_1"
                ? {
                      ...common,
                      type: "S1" as const,
                      sp: resolveSp(level, "HIT"),
                      resistanceRatio: -value(blackboard, "one_minus_status_resistance"),
                  }
                : resolveS2(id, level, common),
    };
}

function resolveS2(
    id: string,
    level: ReturnType<typeof resolveStandard>["skill"]["level"],
    common: { id: string; cost: number; durationTicks: number; defense: number },
) {
    if (id !== "skchr_branch_2" || level.range === null) {
        throw new TypeError(`unsupported Branch skill ${id}`);
    }

    return {
        ...common,
        type: "S2" as const,
        sp: resolveSp(level, "TIME"),
        attack: value(level.blackboard, "atk"),
        trembleTicks: secondsToTicks(value(level.blackboard, "not_combat")),
        range: level.range,
    };
}

export type Parameters = ReturnType<typeof resolve>;
