import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveAftershocks } from "../aftershock.js";

export const operatorId = "char_1027_greyy2";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skcom_quickattack[3]":
            return {
                ...base,
                id,
                type: "S1" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                speed: value(blackboard, "attack_speed"),
            };

        case "skchr_greyy2_2":
            return {
                ...base,
                id,
                type: "S2" as const,
                scale: value(blackboard, "atk_scale"),
                durationTicks: secondsToTicks(value(blackboard, "projectile_delay_time")),
                intervalTicks: secondsToTicks(value(blackboard, "interval")),
                chance: value(blackboard, "prob"),
                sluggishTicks: secondsToTicks(value(blackboard, "sluggish")),
            };

        default:
            throw new RangeError(`unsupported Greyy2 skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_greyy2"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        aftershocks: resolveAftershocks(trait),
        talent:
            talent === undefined
                ? null
                : {
                      chance: value(talent.blackboard, "attack@prob"),
                      sluggishTicks: secondsToTicks(value(talent.blackboard, "attack@sluggish")),
                  },
        sluggishScale:
            configuration.module === null ||
            configuration.module.level === 1 ||
            talent === undefined
                ? 1
                : value(talent.blackboard, "damage_scale"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
