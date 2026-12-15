import { perSecondToPerTick, secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4247_oxi";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_oxi_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "atk_scale"),
                fearTicks: secondsToTicks(value(blackboard, "fear")),
            };

        case "skchr_oxi_2":
            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(value(blackboard, "skill_duration")),
                remainingScale: value(blackboard, "damage_remaining_scale"),
                shelter: value(blackboard, "damage_resistance"),
                holdTicks: secondsToTicks(value(blackboard, "shelter_hold_duration")),
                scale: value(blackboard, "retaliate_atk_scale"),
                healRatio: value(blackboard, "heal_ratio"),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                limit: value(blackboard, "max_stack_cnt"),
                stackTicks: secondsToTicks(value(blackboard, "stack_duration")),
                inputRadius: value(blackboard, "ability_range_radius"),
                buffedScale: value(blackboard, "attack@buffed_attack_atk_scale"),
            };

        case "skchr_oxi_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                scale: value(blackboard, "heatwave_atk_scale"),
                repeatScale: value(blackboard, "same_wave_repeat_damage_scale"),
                speed: perSecondToPerTick(value(blackboard, "wave_speed")),
                collision: value(blackboard, "projectile_range"),
                radius: value(blackboard, "range_radius"),
                extension: value(blackboard, "wave_exit_distance"),
                normal: {
                    halfWidth: value(blackboard, "normal_half_width"),
                    intervalTicks: Math.round(
                        value(blackboard, "normal_interval") * TICKS_PER_SECOND,
                    ),
                },
                overload: {
                    halfWidth: value(blackboard, "overload_half_width"),
                    intervalTicks: secondsToTicks(value(blackboard, "overload_interval")),
                },
            };

        default:
            throw new TypeError(`unsupported Talulah skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [],
    );
    const arcane = talents.find(({ key }) => key === "1");
    if (arcane === undefined) {
        throw new TypeError("Talulah requires her first talent");
    }

    const field = talents.find(({ key }) => key === "2");
    const step = value(arcane.blackboard, "arcane_step");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        burnRatio: value(arcane.blackboard, "ep_damage_ratio"),
        charge:
            step === 0
                ? null
                : {
                      step,
                      limit: Math.round(value(arcane.blackboard, "arcane_max") / step),
                      delayTicks: secondsToTicks(value(arcane.blackboard, "arcane_idle_delay")),
                      intervalTicks: secondsToTicks(
                          value(arcane.blackboard, "arcane_step_interval"),
                      ),
                  },
        field:
            field === undefined
                ? null
                : {
                      durationTicks: secondsToTicks(value(field.blackboard, "field_duration")),
                      intervalTicks: secondsToTicks(value(field.blackboard, "field_interval")),
                      scale: value(field.blackboard, "field_atk_scale"),
                      limit: value(field.blackboard, "max_count"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
