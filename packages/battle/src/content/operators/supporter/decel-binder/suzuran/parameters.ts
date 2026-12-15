import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { parseRange } from "../../../../../data/range.js";

export const operatorId = "char_358_lisa";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_lisa", "uniequip_003_lisa"],
    );
    const support = talents.find((entry) => entry.key === "1");
    const prison = talents.find((entry) => entry.key === "2");
    const recovery = talents.find((entry) => entry.key === "10");
    const base = {
        attributes,
        groupTags,
        position,
        range,
        slowTicks: secondsToTicks(value(trait, "sluggish")),
        support:
            support === undefined
                ? null
                : {
                      speed: value(support.blackboard, "sp_recovery_per_sec"),
                      attack: support.blackboard.find((entry) => entry.key === "atk")?.value ?? 0,
                  },
        prison:
            prison === undefined
                ? null
                : {
                      fragile: value(prison.blackboard, "damage_scale") - 1,
                      reduction: 1 - value(prison.blackboard, "atk"),
                  },
        recoverySpeed:
            recovery === undefined ? 0 : value(recovery.blackboard, "sp_recovery_per_sec"),
        recoveryRange: recovery === undefined ? [] : parseRange(tables.ranges, "y-2"),
    };
    const { id, level } = skill;
    const common = { id, cost: level.cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_lisa_1":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S1" as const,
                    durationTicks: secondsToTicks(level.duration),
                    attack: value(level.blackboard, "atk"),
                    speed: value(level.blackboard, "attack_speed"),
                },
            };

        case "skchr_lisa_2":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    attack: value(level.blackboard, "atk"),
                    maxTargets: value(level.blackboard, "attack@max_target"),
                },
            };

        case "skchr_lisa_3":
            if (level.range === null) {
                throw new TypeError("fox fire requires an attack range");
            }

            return {
                ...base,
                skill: {
                    ...common,
                    type: "S3" as const,
                    durationTicks: secondsToTicks(level.duration),
                    range: level.range,
                    amplification: value(level.blackboard, "scale_delta_to_one"),
                    regeneration: value(level.blackboard, "attack@atk_to_hp_recovery_ratio"),
                },
            };

        default:
            throw new TypeError(`unsupported Suzuran skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
