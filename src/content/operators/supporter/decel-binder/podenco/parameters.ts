import { secondsToTicks } from "../../../../../core/tick.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_258_podego";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_podego"],
    );
    const gardener = talents.find((talent) => talent.key === "1");
    const recovery = talents.find((talent) => talent.key === "10");
    const base = {
        attributes,
        groupTags,
        position,
        range,
        slowTicks: secondsToTicks(value(trait, "sluggish")),
        gardener:
            gardener === undefined
                ? null
                : {
                      attack: value(gardener.blackboard, "atk"),
                      speed: gardener.blackboard.some((entry) => entry.key === "attack_speed")
                          ? value(gardener.blackboard, "attack_speed")
                          : 0,
                  },
        recoverySpeed:
            recovery === undefined ? 0 : value(recovery.blackboard, "sp_recovery_per_sec"),
        recoveryRange: recovery === undefined ? [] : parseRange(tables.ranges, "y-2"),
    };
    const { id, level } = skill;
    const common = { id, sp: resolveSp(level, "TIME"), cost: level.cost };

    switch (id) {
        case "skchr_podego_1":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S1" as const,
                    attackBonus: value(level.blackboard, "atk"),
                    durationTicks: secondsToTicks(level.duration),
                },
            };

        case "skchr_podego_2":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    durationTicks: secondsToTicks(value(level.blackboard, "projectile_delay_time")),
                    attackScale: value(level.blackboard, "atk_scale"),
                },
            };

        default:
            throw new TypeError(`unsupported Podenco skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
