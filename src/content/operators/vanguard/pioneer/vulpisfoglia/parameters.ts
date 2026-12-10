import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Talent } from "../../../common/parameters/talent.js";

export const operatorId = "char_4026_vulpis";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME"), dp: value(blackboard, "cost") };

    switch (id) {
        case "skchr_vulpis_1":
            return {
                ...base,
                type: "S1" as const,
                damageScale: value(blackboard, "extra_damage_ratio"),
            };

        case "skchr_vulpis_2":
            if (range === null) {
                throw new TypeError("Vulpisfoglia S2 requires a range");
            }

            return {
                ...base,
                type: "S2" as const,
                range,
                damageScale: value(blackboard, "atk_scale"),
                maxTargets: value(blackboard, "max_target"),
                sluggishTicks: secondsToTicks(value(blackboard, "sluggish")),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        case "skchr_vulpis_3":
            if (range === null) {
                throw new TypeError("Vulpisfoglia S3 requires a range");
            }

            return {
                ...base,
                type: "S3" as const,
                range,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                attackSpeed: value(blackboard, "attack_speed"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
            };

        default:
            throw new TypeError(`unsupported Vulpisfoglia skill ${id}`);
    }
}

function resolveModule(id: string, trait: Blackboard, talents: readonly Talent[]) {
    if (id === "uniequip_002_vulpis") {
        return {
            type: "X" as const,
            attack: value(trait, "atk"),
            defense: value(trait, "def"),
        };
    }

    const firstCost = talents.find((entry) => entry.key === "1_1_root");
    if (firstCost === undefined) {
        throw new TypeError("Vulpisfoglia SOL-Y requires its first deployment cost talent");
    }

    return {
        type: "Y" as const,
        firstCost: value(firstCost.blackboard, "runtime_cost"),
        firstCamouflage: talents.some((entry) => entry.key === "2_1_root"),
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_vulpis", "uniequip_003_vulpis"],
    );
    const pursuit = talents.find((entry) => entry.key === "1");
    const buildup = talents.find((entry) => entry.key === "2");

    return {
        attributes,
        groupTags,
        position,
        range,
        module:
            configuration.module === null
                ? null
                : resolveModule(configuration.module.id, trait, talents),
        pursuit:
            pursuit === undefined
                ? null
                : {
                      scale: value(pursuit.blackboard, "atk_scale"),
                      windowTicks: secondsToTicks(value(pursuit.blackboard, "interval")),
                  },
        buildup:
            buildup === undefined
                ? null
                : {
                      dpScale: value(buildup.blackboard, "delta_cost_increase_time"),
                      waitTicks: secondsToTicks(value(buildup.blackboard, "interval")),
                      recoveryRatio: value(
                          buildup.blackboard,
                          "vulpis_t_2[heal][interval].hp_recovery_per_sec_by_max_hp_ratio",
                      ),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
