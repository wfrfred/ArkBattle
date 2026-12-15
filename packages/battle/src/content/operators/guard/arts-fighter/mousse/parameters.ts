import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_185_frncat";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard } = level;

    switch (id) {
        case "skchr_frncat_1":
            return {
                type: "S1" as const,
                id,
                sp: resolveSp(level, "ACTION"),
                cost,
                attack: value(blackboard, "atk"),
                reduction: value(blackboard, "frncat_s_1[debuff].atk"),
                debuffTicks: secondsToTicks(value(blackboard, "frncat_s_1[debuff].duration")),
            };

        case "skchr_frncat_2":
            return {
                type: "S2" as const,
                id,
                sp: resolveSp(level, "TIME"),
                cost,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
            };

        default:
            throw new TypeError(`unknown Mousse skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_frncat"],
    );
    const talent = talents.find((talent) => talent.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        doubleChance: talent === undefined ? 0 : value(talent.blackboard, "prob"),
        freeAttackSpeed: configuration.module === null ? 0 : value(trait, "attack_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
