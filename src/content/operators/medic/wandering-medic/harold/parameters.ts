import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_4114_harold";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_harold"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");
    const { id, level } = skill;
    const base = {
        attributes,
        groupTags,
        position,
        range,
        ratio: value(trait, "ep_heal_ratio"),
        resistance: talent === undefined ? 0 : value(talent.blackboard, "ep_damage_resistance"),
    };
    const common = {
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };

    switch (id) {
        case "skcom_heal_up[3]":
            return {
                ...base,
                skill: {
                    ...common,
                    id,
                    type: "S1" as const,
                    attack: value(level.blackboard, "atk"),
                },
            };

        case "skchr_harold_2":
            return {
                ...base,
                skill: {
                    ...common,
                    id,
                    type: "S2" as const,
                    speed: value(level.blackboard, "attack_speed"),
                    epScale: value(level.blackboard, "trait_scale"),
                },
            };

        default:
            throw new RangeError(`unsupported Harold skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
