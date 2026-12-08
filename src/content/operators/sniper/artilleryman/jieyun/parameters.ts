import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";

export const operatorId = "char_4078_bdhkgt";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, skill, talents, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_bdhkgt"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const { blackboard, cost, duration } = skill.level;
    const base = { id: skill.id, cost };

    if (skill.id !== "skchr_bdhkgt_1" && skill.id !== "skchr_bdhkgt_2") {
        throw new TypeError(`unsupported skill ${skill.id} for ${operatorId}`);
    }

    return {
        attributes,
        range,
        groupTags,
        talent:
            talent === undefined
                ? null
                : {
                      attack: value(talent.blackboard, "atk"),
                      costAdjustment: value(talent.blackboard, "runtime_cost"),
                  },
        penetration: module === null ? 0 : value(trait, "def_penetrate_fixed"),
        skill:
            skill.id === "skchr_bdhkgt_1"
                ? {
                      ...base,
                      type: "S1" as const,
                      sp: resolveSp(skill.level, "TIME"),
                      durationTicks: secondsToTicks(duration),
                      attack: value(blackboard, "atk"),
                      speed: value(blackboard, "attack_speed"),
                  }
                : {
                      ...base,
                      type: "S2" as const,
                      sp: resolveSp(skill.level, "ACTION"),
                      scale: value(blackboard, "atk_scale"),
                      moveSpeed: value(blackboard, "move_speed"),
                      lingerTicks: secondsToTicks(value(blackboard, "projectile_delay_time")),
                      radius: value(blackboard, "projectile_range"),
                      intervalTicks: secondsToTicks(value(blackboard, "interval")),
                      slowTicks: secondsToTicks(value(blackboard, "slow_down_duration")),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
