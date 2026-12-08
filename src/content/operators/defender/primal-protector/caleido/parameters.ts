import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { value } from "../../../../../data/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4169_caledo";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;

    switch (id) {
        case "skchr_caledo_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "HIT"),
                attackScale: value(blackboard, "atk_scale"),
                maniaRatio: value(blackboard, "ep_damage_ratio"),
            };

        case "skchr_caledo_2":
            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                maxHp: value(blackboard, "max_hp"),
                maniaRatio: value(blackboard, "attack@ep_damage_ratio"),
                convertedRatio: value(blackboard, "ep_damage_ratio"),
                damageReduction: value(blackboard, "damage_resistance"),
            };

        default:
            throw new TypeError(`unsupported Caleido skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_caledo"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        talent:
            talent === undefined
                ? null
                : {
                      maxHp: value(talent.blackboard, "max_hp"),
                      recoveryRatio: value(talent.blackboard, "hp_ratio_1"),
                      maniaRecoveryRatio: value(talent.blackboard, "hp_ratio_2"),
                  },
        blockedElementalScale: configuration.module === null ? 1 : value(trait, "ep_damage_scale"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
