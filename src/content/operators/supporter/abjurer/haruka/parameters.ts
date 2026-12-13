import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { parseRange } from "../../../../../data/range.js";

export const operatorId = "char_4202_haruka";

function skill({ id, level }: SelectedSkill, tables: Tables) {
    const base = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };
    const b = level.blackboard;

    switch (id) {
        case "skchr_haruka_1":
            return {
                ...base,
                type: "S1" as const,
                speed: value(b, "attack_speed"),
                spread: parseRange(tables.ranges, "x-4"),
            };

        case "skchr_haruka_2":
            return {
                ...base,
                type: "S2" as const,
                attack: value(b, "atk"),
                firstAttack: value(b, "haruka_s_2[first].atk"),
                healBonus: value(b, "attack@max_target_heal_add"),
                bubbleBonus: value(b, "max_target_shield_add"),
                radius: value(b, "ability_range_radius"),
                enemies: value(b, "max_target_extra"),
                scale: value(b, "atk_scale_extra"),
            };

        case "skchr_haruka_3":
            return {
                ...base,
                type: "S3" as const,
                attack: value(b, "atk"),
                range: level.range!,
                interval: value(b, "base_attack_time"),
                shelterScale: value(b, "damage_resistance_scale"),
                levitateTicks: secondsToTicks(value(b, "levitate_duration")),
                intervalTicks: secondsToTicks(value(b, "interval")),
                scale: value(b, "atk_scale"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        position,
        range,
        groupTags,
        trait,
        talents,
        skill: selected,
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_haruka"]);
    const bubble = talents.find((t) => t.key === "1")!.blackboard;
    const burst = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        position,
        range,
        groupTags,
        healScale: value(trait, "heal_scale"),
        attackLimit: value(trait, "attack@max_target"),
        healLimit: value(trait, "attack@max_target_heal"),
        bubbleLimit: value(bubble, "max_target_shield"),
        delayTicks: secondsToTicks(value(bubble, "interval")),
        shelter: value(bubble, "damage_resistance"),
        burst: burst
            ? {
                  scale: value(burst, "heal_scale"),
                  sp: burst.some((t) => t.key === "prob")
                      ? { probability: value(burst, "prob"), amount: value(burst, "sp") }
                      : null,
              }
            : null,
        skill: skill(selected, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;
