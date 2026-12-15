import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_206_gnosis";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME"), scale: value(blackboard, "atk_scale") };

    switch (id) {
        case "skchr_gnosis_1":
            return { ...base, type: "S1" as const };

        case "skchr_gnosis_2":
            return {
                ...base,
                type: "S2" as const,
                coldTicks: secondsToTicks(value(blackboard, "cold")),
            };

        case "skchr_gnosis_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                speed: value(blackboard, "attack_speed"),
                targets: value(blackboard, "max_target"),
            };

        default:
            throw new TypeError(`unsupported Gnosis skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_gnosis", "uniequip_003_gnosis", "uniequip_004_gnosis"],
    );
    const ice = talents.find((entry) => entry.key === "1")?.blackboard;
    const kjerag = talents.find((entry) => entry.key === "2")?.blackboard;
    const recovery = talents.find((entry) => entry.key === "10")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        ice:
            ice === undefined
                ? null
                : {
                      ticks: secondsToTicks(value(ice, "cold")),
                      cold: value(ice, "damage_scale_cold") - 1,
                      frozen: value(ice, "damage_scale_freeze") - 1,
                  },
        kjerag:
            kjerag === undefined
                ? null
                : {
                      delay: secondsToTicks(value(kjerag, "interval")),
                      resistance: -value(kjerag, "one_minus_status_resistance"),
                      attack: kjerag.find((entry) => entry.key === "atk")?.value ?? 0,
                  },
        weaken:
            configuration.module?.id === "uniequip_002_gnosis"
                ? {
                      reduction: -value(trait, "atk"),
                      durationTicks: secondsToTicks(value(trait, "duration")),
                  }
                : null,
        recovery: recovery === undefined ? null : value(recovery, "sp_recovery_per_sec"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
