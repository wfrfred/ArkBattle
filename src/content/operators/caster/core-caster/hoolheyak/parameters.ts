import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4027_heyak";

const moduleX = "uniequip_002_heyak";
const moduleY = "uniequip_003_heyak";
const isw = "uniequip_004_heyak";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_heyak_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "atk_scale"),
                levitateTicks: secondsToTicks(value(blackboard, "levitate")),
            };

        case "skchr_heyak_2":
            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                scale: value(blackboard, "attack@atk_scale"),
                probability: value(blackboard, "attack@prob"),
                levitateTicks: secondsToTicks(value(blackboard, "attack@levitate")),
            };

        case "skchr_heyak_3":
            if (range === null) {
                throw new TypeError("missing Hoolheyak S3 range");
            }

            return {
                ...base,
                type: "S3" as const,
                range,
                durationTicks: secondsToTicks(duration),
                intervalDelta: secondsToTicks(value(blackboard, "base_attack_time")),
                minScale: value(blackboard, "attack@min_atk_scale"),
                maxScale: value(blackboard, "attack@max_atk_scale"),
                levitateTicks: secondsToTicks(value(blackboard, "attack@levitate")),
            };

        default:
            throw new TypeError(`unsupported Hoolheyak skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY, isw],
    );
    const air = talents.find(({ key }) => key === "1")?.blackboard;
    const mass = talents.find(({ key }) => key === "2")?.blackboard;
    const fragile = talents.find(({ key }) => key === "10")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        penetration:
            configuration.module?.id === moduleX ? value(trait, "magic_resist_penetrate_fixed") : 0,
        eliteHitSp: configuration.module?.id === moduleY ? value(trait, "sp") : 0,
        airScale: air === undefined ? 1 : value(air, "atk_scale"),
        silenceTicks: air === undefined ? 0 : secondsToTicks(value(air, "silence")),
        massThreshold: mass === undefined ? null : value(mass, "hp_ratio"),
        artsFragile:
            fragile === undefined
                ? null
                : {
                      threshold: value(fragile, "hp_ratio"),
                      ratio: value(fragile, "damage_scale") - 1,
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
