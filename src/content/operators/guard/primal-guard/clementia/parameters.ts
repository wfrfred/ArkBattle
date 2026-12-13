import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4231_clemnt";

function resolveSkill({ id, level }: SelectedSkill, tables: Tables) {
    const { cost, range, blackboard } = level;
    const read = (key: string) => value(blackboard, key);

    if (id === "skchr_clemnt_1") {
        return {
            type: "S1" as const,
            id,
            cost,
            sp: resolveSp(level, "ACTION"),
            scale: read("atk_scale"),
            erosion: read("ep_damage_ratio"),
        };
    }
    if (range === null) {
        throw new TypeError("Clementia attack modes require an attack range");
    }

    const mode = {
        id,
        cost,
        range,
        sp: resolveSp(level, "TIME"),
        count: read("attack@max_target"),
    };

    switch (id) {
        case "skchr_clemnt_2":
            return {
                ...mode,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                speed: read("attack_speed"),
                scale: read("attack@aoe_atk_scale"),
                capacity: read("attack@max_passenger_cnt"),
                mass: read("attack@max_passenger_mass"),
                slow: 1 + read("attack@move_speed"),
                injury: read("attack@water_element"),
                vortexScale: read("attack@physical_atk_scale"),
            };

        case "skchr_clemnt_3":
            return {
                ...mode,
                type: "S3" as const,
                scale: read("attack@atk_scale"),
                erosion: read("attack@ep_damage_ratio"),
                markTicks: secondsToTicks(read("attack@ep_break_duration")),
                exclusionTicks: secondsToTicks(read("ep_break_duration")),
                ammo: read("trigger_time"),
                lifetimeTicks: secondsToTicks(read("projectile_life_time")),
                cross: parseRange(tables.ranges, "x-5"),
                physical: read("s3_atk_scale"),
                elemental: read("ep_damage_scale"),
            };

        default:
            throw new TypeError(`unsupported Clementia skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [],
    );
    const dice = talents.find((entry) => entry.key === "1")?.blackboard;
    const resistance = talents.find((entry) => entry.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill, tables),
        dice:
            dice === undefined
                ? null
                : {
                      scale: value(dice, "t1_atk_scale"),
                      normal: value(dice, "prob_normal"),
                      reduced: value(dice, "prob_special"),
                  },
        resistance:
            resistance === undefined
                ? null
                : {
                      normal: value(resistance, "damage_resistance_normal"),
                      seamonster: value(resistance, "damage_resistance_seamonster"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
