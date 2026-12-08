import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_492_quercu";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_quercu"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    if (skill.id !== "skchr_quercu_1" && skill.id !== "skchr_quercu_2") {
        throw new TypeError(`unsupported skill ${skill.id} for ${operatorId}`);
    }

    const { blackboard, cost, duration } = skill.level;
    const base = { id: skill.id, sp: resolveSp(skill.level, "TIME"), cost };

    return {
        attributes,
        range,
        groupTags,
        position,
        healScale: value(trait, "heal_scale"),
        shelter:
            talent === undefined
                ? null
                : {
                      threshold: value(talent.blackboard, "hp_ratio"),
                      ratio: value(talent.blackboard, "damage_resistance"),
                  },
        skill:
            skill.id === "skchr_quercu_1"
                ? { ...base, type: "S1" as const, attack: value(blackboard, "atk") }
                : {
                      ...base,
                      type: "S2" as const,
                      speed: value(blackboard, "attack_speed"),
                      spGain: value(blackboard, "sp"),
                      durationTicks: secondsToTicks(duration),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
