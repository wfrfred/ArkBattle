import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_4193_lemuen";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_lemuen", "uniequip_003_lemuen"],
    );
    const pursuit = talents.find((t) => t.key === "1")?.blackboard;
    const extradition = talents.find((t) => t.key === "2")?.blackboard;
    const distance = talents.find((t) => t.key === "10_root")?.blackboard;
    const base = {
        attributes,
        groupTags,
        position,
        range,
        pursuit: pursuit && {
            ticks: secondsToTicks(value(pursuit, "interval")),
            scale: value(pursuit, "damage_scale"),
            extra: pursuit.find((entry) => entry.key === "damage_scale_add")?.value ?? 0,
        },
        extradition: extradition && {
            ticks: secondsToTicks(value(extradition, "interval")),
            attack: value(extradition, "atk"),
            ammo: value(extradition, "add_count"),
            alliedAmmo: value(extradition, "ex_add_count"),
        },
        distance:
            distance === undefined
                ? null
                : {
                      minimum: value(distance, "min_dist"),
                      maximum: value(distance, "max_dist"),
                      ratio: value(distance, "damage_scale"),
                  },
        recovery: configuration.module?.id === "uniequip_002_lemuen" ? value(trait, "sp") : null,
    };
    if (
        base.distance &&
        (base.distance.minimum < 0 || base.distance.maximum <= base.distance.minimum)
    ) {
        throw new RangeError("invalid Deadeye module distance interval");
    }

    const { id, level } = skill;
    const { cost, blackboard } = level;
    const amount = value(blackboard, "attack@trigger_time");
    assertPositiveSafeInteger(amount, "Lemuen ammunition");

    switch (id) {
        case "skchr_lemuen_1":
            return {
                ...base,
                skill: {
                    type: "S1" as const,
                    id,
                    cost,
                    amount,
                    sp: resolveSp(level, "ACTION"),
                    scale: value(blackboard, "attack@atk_scale"),
                },
            };

        case "skchr_lemuen_2":
            return {
                ...base,
                skill: {
                    type: "S2" as const,
                    id,
                    cost,
                    amount,
                    sp: resolveSp(level, "TIME"),
                    attack: value(blackboard, "atk"),
                    speed: value(blackboard, "attack_speed"),
                    aimTicks: secondsToTicks(value(blackboard, "attack@aim_duration")),
                    interval: value(blackboard, "attack@interval") * TICKS_PER_SECOND,
                    initial: value(blackboard, "attack@main_atk_scale"),
                    increment: value(blackboard, "attack@ex_atk_scale"),
                    maximum: value(blackboard, "attack@fin_atk_scale"),
                },
            };

        case "skchr_lemuen_3":
            return {
                ...base,
                skill: {
                    type: "S3" as const,
                    id,
                    cost,
                    amount,
                    sp: resolveSp(level, "TIME"),
                    interval: secondsToTicks(value(blackboard, "attack@aim_interval")),
                    offset: value(blackboard, "attack@emit_offset"),
                    radius: value(blackboard, "attack@projectile_range"),
                    center: value(blackboard, "attack@dist_1"),
                    innerScale: value(blackboard, "attack@proj_atk_scale_1"),
                    outerScale: value(blackboard, "attack@proj_atk_scale_2"),
                },
            };

        default:
            throw new RangeError(`unsupported Lemuen skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
