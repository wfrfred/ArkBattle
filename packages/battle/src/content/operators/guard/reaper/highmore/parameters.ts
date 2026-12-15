import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { value } from "../../../../../data/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";

export const operatorId = "char_4066_highmo";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_highmo"],
    );
    const talent = talents.find((entry) => entry.key === "2");
    const { blackboard, cost, duration } = skill.level;
    const base = {
        attributes,
        groupTags,
        position,
        range,
        healing: value(trait, "value"),
        elementalHealing: talent === undefined ? null : value(talent.blackboard, "value"),
    };

    switch (skill.id) {
        case "skchr_highmo_1":
            return {
                ...base,
                skill: {
                    id: skill.id,
                    type: "S1" as const,
                    cost,
                    sp: resolveSp(skill.level, "ACTION"),
                    scale: value(blackboard, "atk_scale"),
                },
            };

        case "skchr_highmo_2":
            return {
                ...base,
                skill: {
                    id: skill.id,
                    type: "S2" as const,
                    cost,
                    sp: resolveSp(skill.level, "TIME"),
                    durationTicks: secondsToTicks(duration),
                    attack: value(blackboard, "atk"),
                    dodge: value(blackboard, "prob"),
                    healRatio: value(blackboard, "hp_ratio"),
                },
            };

        default:
            throw new TypeError(`unsupported Highmore skill ${skill.id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
