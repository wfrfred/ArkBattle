import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4244_tocka";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_tocka_1":
            return {
                ...base,
                type: "S1" as const,
                targets: value(blackboard, "max_target"),
                scale: value(blackboard, "shield_atk_scale"),
                seconds: value(blackboard, "shield_time"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        case "skchr_tocka_2":
            return {
                ...base,
                type: "S2" as const,
                speed: value(blackboard, "attack_speed"),
                durationTicks: secondsToTicks(value(blackboard, "buff_duration")),
            };

        case "skchr_tocka_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                speed: value(blackboard, "attack_speed"),
                targets: value(blackboard, "attack@max_target"),
                scale: value(blackboard, "attack@atk_scale"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
                bonus: value(blackboard, "bonus_init_atk"),
                decay: value(blackboard, "bonus_atk_dec_per_sec"),
                bonusTicks: secondsToTicks(value(blackboard, "bonus_duration")),
                spGain: value(blackboard, "bonus_sp"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [],
    );
    const first = talents.find((t) => t.key === "1")?.blackboard;
    const second = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        range,
        groupTags,
        position,
        skill: resolveSkill(skill),
        recovery: first ? { sp: value(first, "sp"), heal: value(first, "heal_scale") } : null,
        imprint: second
            ? {
                  durationTicks: secondsToTicks(value(second, "attack@t2_buff_duration")),
                  scale: value(second, "attack@t2_magic_atk_scale"),
                  radius: value(second, "attack@projectile_range"),
                  weaken: -value(second, "attack@t2_atk"),
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
