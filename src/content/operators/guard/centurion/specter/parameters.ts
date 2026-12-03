import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_143_ghost";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, trait, module, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_ghost"],
    );
    const regeneration = talents.find((candidate) => candidate.key === "1");
    const abyssal = talents.find((candidate) => candidate.key === "2");
    const { id, level } = skill;
    const { cost, duration, blackboard } = level;
    if (id !== "skcom_atk_up[3]" && id !== "skchr_ghost_2") {
        throw new TypeError(`unsupported Specter skill ${id}`);
    }

    const base = {
        id,
        sp: resolveSp(level, "TIME"),
        cost,
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };

    return {
        attributes,
        groupTags,
        range,
        maxHpBonus: regeneration === undefined ? 0 : value(regeneration.blackboard, "max_hp"),
        recoveryRatio:
            regeneration === undefined
                ? 0
                : value(regeneration.blackboard, "hp_recovery_per_sec_by_max_hp_ratio"),
        blockedAttackScale: module === null ? 1 : value(trait, "atk_scale"),
        abyssalDamageScale: abyssal === undefined ? 1 : value(abyssal.blackboard, "damage_scale"),
        skill:
            id === "skcom_atk_up[3]"
                ? { ...base, type: "S1" as const }
                : {
                      ...base,
                      type: "S2" as const,
                      stunTicks: secondsToTicks(value(blackboard, "stun")),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
