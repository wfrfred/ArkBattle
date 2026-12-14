import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_1037_amiya3";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
    };

    switch (id) {
        case "skchr_amiya3_1":
            if (level.range === null) {
                throw new TypeError("Amiya S1 requires a healing range");
            }

            return {
                ...base,
                type: "S1" as const,
                attackSpeed: value(blackboard, "attack_speed"),
                healScale: value(blackboard, "heal_scale"),
                healRange: level.range,
            };

        case "skchr_amiya3_2":
            return {
                ...base,
                type: "S2" as const,
                scale: value(blackboard, "atk_scale"),
                attackPerTarget: value(blackboard, "atk"),
                maxStacks: value(blackboard, "max_stack_cnt"),
                uses: value(blackboard, "skill_max_trigger_time"),
                debuffTicks: secondsToTicks(value(blackboard, "amiya3_s_2[debuff].duration")),
                attackSpeed: value(blackboard, "amiya3_s_2[debuff].attack_speed"),
                moveSpeed: value(blackboard, "amiya3_s_2[debuff].move_speed"),
            };

        default:
            throw new RangeError(`unsupported Medic Amiya skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_amiya3"],
    );
    const talent = talents.find((entry) => entry.key === "1")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        healScale: value(trait, "scale"),
        talent: talent
            ? {
                  maxHp: value(talent, "max_hp"),
                  recovery: value(talent, "hp_recovery_per_sec_by_max_hp_ratio"),
              }
            : null,
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
