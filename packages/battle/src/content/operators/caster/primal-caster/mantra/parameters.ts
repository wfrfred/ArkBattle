import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4204_mantra";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;

    switch (id) {
        case "skchr_mantra_1":
            return {
                id,
                cost,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
                epRatio: value(blackboard, "ep_damage_ratio"),
                elementScale: value(blackboard, "element_atk_scale"),
            };

        case "skchr_mantra_2":
            return {
                id,
                cost,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                intervalDelta: secondsToTicks(value(blackboard, "base_attack_time")),
                scale: value(blackboard, "attack@atk_scale"),
                jumpScale: value(blackboard, "attack@chain.atk_scale"),
                maxHits: value(blackboard, "attack@times"),
                epRatio: value(blackboard, "attack@ep_damage_ratio"),
                elementScale: value(blackboard, "attack@element_atk_scale"),
            };

        case "skchr_mantra_3":
            if (range === null) {
                throw new RangeError("missing Mantra S3 range");
            }

            return {
                id,
                cost,
                range,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                maxTargets: value(blackboard, "attack@max_target"),
                scale: value(blackboard, "atk_scale"),
                maxHits: value(blackboard, "max_target"),
                maxTriggers: value(blackboard, "max_trigger_cnt"),
                layers: value(blackboard, "per_active"),
                intervalTicks: secondsToTicks(value(blackboard, "interval_projectile_trigger")),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_mantra"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        resonance:
            talent === undefined
                ? null
                : {
                      scale: value(talent.blackboard, "atk_scale"),
                      retention: value(talent.blackboard, "prob"),
                  },
        markEntrance: talents.some((candidate) => candidate.key === "2"),
        burstScale: configuration.module === null ? 1 : value(trait, "damage_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
