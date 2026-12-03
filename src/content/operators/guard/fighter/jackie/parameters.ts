import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_347_jaksel";

function resolveSkill({ id, level }: ReturnType<typeof resolveStandard>["skill"]) {
    const { cost, duration, blackboard } = level;

    switch (id) {
        case "skchr_jaksel_1":
            return {
                type: "S1" as const,
                id,
                sp: resolveSp(level, "ACTION"),
                cost,
                attackScale: value(blackboard, "atk_scale"),
            };

        case "skchr_jaksel_2":
            return {
                type: "S2" as const,
                id,
                sp: resolveSp(level, "TIME"),
                cost,
                durationTicks: secondsToTicks(duration),
                attackScale: value(blackboard, "attack@atk_scale"),
                evadeChance: value(blackboard, "jaksel_skill_2[evade].prob"),
                intervalScale: value(blackboard, "base_attack_time"),
            };

        default:
            throw new TypeError(`unknown Jackie skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_jaksel"],
    );
    const talent = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        range,
        skill: resolveSkill(skill),
        talent:
            talent === undefined
                ? null
                : {
                      evadeChance: value(talent.blackboard, "prob"),
                      attackSpeed: value(
                          talent.blackboard,
                          "charge_atk_speed_on_evade.attack_speed",
                      ),
                      durationTicks: secondsToTicks(
                          value(talent.blackboard, "charge_atk_speed_on_evade.duration"),
                      ),
                  },
        moduleEvadeChance: configuration.module === null ? 0 : value(trait, "prob"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
