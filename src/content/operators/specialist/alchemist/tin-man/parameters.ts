import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4151_tinman";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;
    const common = {
        id,
        cost,
        durationTicks: secondsToTicks(value(blackboard, "projectile_delay_time")),
        radius: value(blackboard, "projectile_range"),
        damageScale: value(blackboard, "atk_scale"),
    };

    switch (id) {
        case "skchr_tinman_1":
            return {
                ...common,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                weaken: -value(blackboard, "atk"),
            };

        case "skchr_tinman_2":
            return {
                ...common,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                recoveryRatio: value(blackboard, "hp_recovery_per_sec_ratio"),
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
        ["uniequip_002_tinman"],
    );
    const talent = talents.find((entry) => entry.key === "2");
    const trait = talents.find((entry) => entry.key === "10");

    return {
        attributes,
        groupTags,
        position,
        range,
        talent: talent === undefined ? null : value(talent.blackboard, "skill@damage_scale"),
        moduleRecovery: trait === undefined ? null : value(trait.blackboard, "sp_recovery_per_sec"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
