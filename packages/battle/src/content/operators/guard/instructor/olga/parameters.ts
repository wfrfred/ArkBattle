import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4245_alga";

function resolveSkill({ id, level }: SelectedSkill) {
    switch (id) {
        case "skchr_alga_1":
            return {
                id,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                cost: level.cost,
                scale: value(level.blackboard, "atk_scale"),
            };

        case "skchr_alga_2":
            if (level.range === null) {
                throw new TypeError("Olga S2 requires an attack range");
            }

            return {
                id,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                cost: level.cost,
                durationTicks: secondsToTicks(level.duration),
                range: level.range,
                attack: value(level.blackboard, "atk"),
                talentScale: value(level.blackboard, "talent_scale"),
                debuffTicks: secondsToTicks(value(level.blackboard, "attack@debuff_duration")),
                taunt: value(level.blackboard, "attack@taunt_level"),
            };

        default:
            throw new TypeError(`unsupported Olga skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_alga"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    if (talent?.rangeId == null) {
        throw new TypeError("Olga requires a talent range");
    }

    return {
        attributes,
        range,
        groupTags,
        position,
        unblockedScale: value(trait, "atk_scale"),
        talent: {
            attack: value(talent.blackboard, "alga[atk_up].atk"),
            eliteAttack: value(talent.blackboard, "alga[check_enemy].atk"),
            range: parseRange(tables.ranges, talent.rangeId),
        },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
