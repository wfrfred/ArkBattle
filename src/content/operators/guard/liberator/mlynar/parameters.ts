import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveCharge } from "../trait.js";

export const operatorId = "char_4064_mlynar";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, range } = level;
    const base = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
        scale: value(blackboard, "attack@atk_scale"),
    };

    if (id === "skchr_mlynar_1") {
        return { ...base, type: "S1" as const, defense: value(blackboard, "def") };
    }
    if (range === null) {
        throw new TypeError(`missing attack range for ${id}`);
    }

    switch (id) {
        case "skchr_mlynar_2":
            return {
                ...base,
                type: "S2" as const,
                range,
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
            };

        case "skchr_mlynar_3":
            return {
                ...base,
                type: "S3" as const,
                range,
                targets: value(blackboard, "attack@max_target"),
                addition: value(blackboard, "atk_scale"),
                chargeScale: value(blackboard, "trait_up"),
                perKill: value(blackboard, "per_kill_reduce"),
            };

        default:
            throw new TypeError(`unsupported Mlynar skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_mlynar"],
    );
    const ranger = talents.find((talent) => talent.key === "1");
    const indifferent = talents.find((talent) => talent.key === "2");

    return {
        attributes,
        range,
        groupTags,
        position,
        charge: resolveCharge(trait, talents),
        skill: resolveSkill(skill),
        ranger: ranger
            ? {
                  range: parseRange(tables.ranges, "x-4"),
                  count: value(ranger.blackboard, "cnt"),
                  scale: value(ranger.blackboard, "atk_scale_base"),
                  enhanced: value(ranger.blackboard, "atk_scale_up"),
                  reduction: value(ranger.blackboard, "damage_resistance"),
              }
            : null,
        retaliation: indifferent
            ? {
                  taunt: value(indifferent.blackboard, "taunt_level"),
                  scale: value(indifferent.blackboard, "atk_scale"),
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
