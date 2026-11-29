import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../configuration.js";
import { resolveStandard, value } from "../../../standard.js";

export const operatorId = "char_328_cammou";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    if (configuration.module !== null && configuration.module.id !== "uniequip_002_cammou") {
        throw new RangeError("unsupported Click module");
    }

    const {
        attributes,
        groupTags,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables);
    const { cost, sp, trigger, duration, blackboard } = level;
    const talent = talents.find((talent) => talent.key === "1");
    const base = {
        id,
        cost,
        sp,
        trigger,
        durationTicks: secondsToTicks(duration),
        attackBonus: value(blackboard, "atk"),
    };

    function skill() {
        if (id === "skcom_atk_up[2]") {
            return { ...base, type: "ATTACK_UP" as const };
        }
        if (id !== "skchr_cammou_2" || level.range === null) {
            throw new TypeError("unsupported Click skill");
        }

        return {
            ...base,
            type: "SYNCHRONIZED_ATTACK" as const,
            range: level.range,
            stunChance: value(blackboard, "attack@prob"),
            stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
        };
    }

    return {
        attributes,
        groupTags,
        range,
        skill: skill(),
        attackSpeed: talent === undefined ? 0 : value(talent.blackboard, "attack_speed"),
        initialScale: value(trait, "init_atk_scale"),
        scalePerStack: value(trait, "delta_atk_scale"),
        maxStacks: value(trait, "max_stack_cnt"),
        maxScale: value(trait, "max_atk_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
