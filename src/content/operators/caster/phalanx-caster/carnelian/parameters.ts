import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTrait } from "../trait.js";

export const operatorId = "char_426_billro";

const x = "uniequip_002_billro";
const y = "uniequip_003_billro";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard: b, range, cost, duration } = level;
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attack: value(b, "atk"),
    };

    switch (id) {
        case "skchr_billro_1":
            return { ...base, type: "S1" as const, defense: value(b, "def") };

        case "skchr_billro_2":
            return {
                ...base,
                type: "S2" as const,
                interval: value(b, "base_attack_time") * TICKS_PER_SECOND,
                slowTicks: secondsToTicks(value(b, "attack@sluggish")),
                bindTicks: secondsToTicks(value(b, "attack@root")),
            };

        case "skchr_billro_3":
            if (!range) {
                throw new TypeError("missing Carnelian S3 range");
            }

            return { ...base, type: "S3" as const, range, damage: value(b, "attack@damage_scale") };

        default:
            throw new TypeError(`unsupported Carnelian skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, range, groupTags, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [x, y],
    );
    const meal = talents.find((t) => t.key === "1");
    const recovery = talents.find((t) => t.key === "2");
    const taunt = talents.find((t) => t.key === "11");
    const boost = configuration.module?.id === x && configuration.module.level >= 2;

    return {
        attributes,
        position,
        range,
        groupTags,
        trait: resolveTrait(trait, talents),
        skill: resolveSkill(skill),
        meal: meal
            ? {
                  normal: value(meal.blackboard, "heal_scale"),
                  charged: value(meal.blackboard, "billro_t_1[enhance].heal_scale"),
              }
            : null,
        maxHp: boost
            ? {
                  normal: value(trait, "billro_e_002[max_hp_buff].max_hp"),
                  charged: value(trait, "billro_e_002[max_hp_enhance_buff].max_hp"),
              }
            : null,
        recovery: recovery ? value(recovery.blackboard, "sp_recovery_per_sec") : null,
        taunt: taunt ? value(taunt.blackboard, "taunt_level") : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
