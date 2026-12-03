import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_328_cammou";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_cammou"]);
    const { cost, duration, blackboard } = level;
    const talent = talents.find((talent) => talent.key === "1");
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attackBonus: value(blackboard, "atk"),
    };

    function skill() {
        if (id === "skcom_atk_up[2]") {
            return { ...base, type: "S1" as const };
        }
        if (id !== "skchr_cammou_2" || level.range === null) {
            throw new TypeError("unsupported Click skill");
        }

        return {
            ...base,
            type: "S2" as const,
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
