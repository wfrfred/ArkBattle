import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_4041_chnut";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_chnut"],
    );
    const talent = talents.find((talent) => talent.key === "1");
    const base = {
        attributes,
        groupTags,
        position,
        range,
        ratio: value(trait, "ep_heal_ratio"),
        groundScale: talent === undefined ? 1 : value(talent.blackboard, "ep_heal_scale"),
    };
    const { id, level } = skill;
    const common = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    if (id === "skchr_chnut_1") {
        return {
            ...base,
            skill: {
                ...common,
                type: "S1" as const,
                epScale: value(level.blackboard, "trait_scale"),
            },
        };
    }

    if (id !== "skchr_chnut_2" || level.range === null) {
        throw new TypeError("unknown Chestnut skill");
    }

    return {
        ...base,
        skill: {
            ...common,
            type: "S2" as const,
            durationTicks: secondsToTicks(level.duration),
            range: level.range,
            speed: value(level.blackboard, "attack_speed"),
            repeatScale: value(level.blackboard, "attack@heal_continuously_scale"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
