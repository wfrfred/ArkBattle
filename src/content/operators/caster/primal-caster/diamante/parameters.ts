import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_499_kaitou";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        elementalScale: value(blackboard, "attack@extra_ep_damage_scale"),
    };

    switch (id) {
        case "skchr_kaitou_1":
            return {
                ...base,
                type: "S1" as const,
                attack: value(blackboard, "atk"),
                epRatio: value(blackboard, "attack@ep_damage_ratio"),
            };

        case "skchr_kaitou_2":
            return {
                ...base,
                type: "S2" as const,
                speed: value(blackboard, "attack_speed"),
            };

        default:
            throw new RangeError(`unsupported Kaitou skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_kaitou"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        talent: talent === undefined ? null : value(talent.blackboard, "atk"),
        burstDamageScale: configuration.module === null ? 1 : value(trait, "damage_scale"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
