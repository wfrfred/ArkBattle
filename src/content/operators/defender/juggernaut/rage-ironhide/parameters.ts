import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_618_acrbot";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        position,
        range,
        skill,
        talents,
        trait,
        module: stage,
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_acrbot"]);
    const chief = talents.find((talent) => talent.key === "1")?.blackboard;
    const blast = talents.find((talent) => talent.key === "2")?.blackboard;
    const { id, level } = skill;
    if (id !== "skchr_acrbot_1") {
        throw new TypeError(`unsupported Rage Ironhide skill ${id}`);
    }

    const { blackboard, cost, duration } = level;

    return {
        attributes,
        groupTags,
        position,
        range,
        blockedDamageScale: stage === null ? 1 : value(trait, "damage_scale"),
        chief:
            chief === undefined
                ? null
                : {
                      block: value(chief, "block_cnt"),
                      forward: value(chief, "ability_range_forward_extend"),
                  },
        blast:
            blast === undefined
                ? null
                : {
                      radius: value(blast, "projectile_range"),
                      attackScale: value(blast, "atk_scale"),
                      stunTicks: secondsToTicks(value(blast, "stun")),
                  },
        skill: {
            id,
            cost,
            sp: resolveSp(level, "ACTION"),
            durationTicks: secondsToTicks(duration),
            intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
            attack: value(blackboard, "atk"),
            maxHp: value(blackboard, "max_hp"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
