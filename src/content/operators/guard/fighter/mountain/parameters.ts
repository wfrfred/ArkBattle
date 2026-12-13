import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { value } from "../../../../../data/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_264_f12yin";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, range, duration } = level;

    switch (id) {
        case "skchr_f12yin_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
                targets: value(blackboard, "max_target"),
            };

        case "skchr_f12yin_2":
            if (range === null) {
                throw new TypeError(`missing skill range for ${id}`);
            }

            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                range,
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                capacity: value(blackboard, "block_cnt"),
                recovery: value(blackboard, "hp_recovery_per_sec_by_max_hp_ratio"),
            };

        case "skchr_f12yin_3":
            if (range === null) {
                throw new TypeError(`missing skill range for ${id}`);
            }

            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                range,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                interval: value(blackboard, "base_attack_time"),
                chance: value(blackboard, "talent@prob"),
                force: value(blackboard, "attack@force"),
                targets: value(blackboard, "attack@max_target"),
            };

        default:
            throw new TypeError(`unknown Mountain skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_f12yin", "uniequip_003_f12yin"],
    );
    const punch = talents.find((talent) => talent.key === "1")?.blackboard;
    const physique = talents.find((talent) => talent.key === "2")?.blackboard;
    const tremble = talents.find((talent) => talent.key === "11")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        punch:
            punch === undefined
                ? null
                : {
                      chance: value(punch, "prob"),
                      scale: value(punch, "atk_scale"),
                      attack: value(punch, "atk"),
                      durationTicks: secondsToTicks(value(punch, "duration")),
                  },
        physique:
            physique === undefined
                ? null
                : { defense: value(physique, "def"), chance: value(physique, "prob") },
        trembleTicks: tremble === undefined ? null : secondsToTicks(value(tremble, "not_combat")),
        dodge: configuration.module?.id === "uniequip_003_f12yin" ? value(trait, "prob") : null,
        speed:
            configuration.module?.id === "uniequip_002_f12yin"
                ? value(trait, "attack_speed")
                : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
