import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveStacks } from "../drone.js";

export const operatorId = "char_1038_whitw2";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, range, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME"), attackBonus: value(blackboard, "atk") };
    if (id === "skchr_whitw2_1") {
        return { ...base, type: "S1" as const };
    }

    const timed = {
        ...base,
        durationTicks: secondsToTicks(duration),
        slots: 1 + value(blackboard, "attack@cnt"),
        fearTicks: secondsToTicks(value(blackboard, "attack@fear")),
    };
    if (id === "skchr_whitw2_2" && range !== null) {
        return {
            ...timed,
            type: "S2" as const,
            range,
            fearChance: value(blackboard, "attack@prob"),
        };
    }
    if (id !== "skchr_whitw2_3") {
        throw new TypeError("unsupported Lappland the Decadenza skill");
    }

    return {
        ...timed,
        type: "S3" as const,
        scatterTicks: secondsToTicks(value(blackboard, "attack@times")),
        slow: value(blackboard, "attack@move_speed"),
        damageScale: value(blackboard, "attack@magic_atk_scale"),
        orbitSpeed: value(blackboard, "attack@projectile_move_speed"),
        radius: value(blackboard, "attack@range_radius"),
        turnSpeed: value(blackboard, "attack@projectile_turn_speed"),
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_whitw2"],
    );
    const leader = talents.find((t) => t.key === "1")?.blackboard;
    const honor = talents.find((t) => t.key === "2")?.blackboard;
    const stacks = resolveStacks(trait);
    const maxScale =
        leader === undefined ? stacks.maxScale : stacks.maxScale * value(leader, "scale");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        stacks,
        leader:
            leader === undefined
                ? null
                : {
                      interval: secondsToTicks(value(leader, "interval")),
                      boosted: {
                          ...stacks,
                          maxScale,
                          maxStacks: Math.ceil(
                              (maxScale - stacks.initialScale) / stacks.scalePerStack,
                          ),
                      },
                      silenceTicks: secondsToTicks(value(leader, "attack@silence_duration")),
                  },
        honor:
            honor === undefined
                ? null
                : { sp: value(honor, "sp"), speed: value(honor, "attack_speed") },
    };
}

export type Parameters = ReturnType<typeof resolve>;
