import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4232_hbound";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;
    const common = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(value(blackboard, "projectile_delay_time")),
        radius: value(blackboard, "projectile_range"),
        damageScale: value(blackboard, "atk_scale"),
        intervalTicks: secondsToTicks(value(blackboard, "interval")),
        moveSpeed: value(blackboard, "move_speed"),
    };

    switch (id) {
        case "skchr_hbound_1":
            return { ...common, type: "S1" as const };

        case "skchr_hbound_2":
            return {
                ...common,
                type: "S2" as const,
                heavyDamageScale: value(blackboard, "heavy_atk_scale"),
                massThreshold: value(blackboard, "value"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_hbound"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const trait = talents.find((entry) => entry.key === "10");

    return {
        attributes,
        groupTags,
        position,
        range,
        talent:
            talent === undefined
                ? null
                : {
                      light: -value(talent.blackboard, "hitrate"),
                      heavy: -value(talent.blackboard, "heavy_hitrate"),
                      massThreshold: value(talent.blackboard, "value"),
                  },
        moduleRecovery: trait === undefined ? null : value(trait.blackboard, "sp_recovery_per_sec"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
