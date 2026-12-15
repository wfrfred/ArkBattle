import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_1047_halo2";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, blackboard, range } = level;

    switch (id) {
        case "skchr_halo2_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
                maxTargets: value(blackboard, "attack@chain.max_target"),
                radius: value(blackboard, "attack@projectile_range"),
            };

        case "skchr_halo2_2":
            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
                linkScale: value(blackboard, "atk_scale_link"),
                maxTargets: value(blackboard, "max_target_attack"),
                links: value(blackboard, "max_target"),
                force: value(blackboard, "force"),
                slowTicks: secondsToTicks(value(blackboard, "sluggish")),
            };

        case "skchr_halo2_3":
            if (!range) {
                throw new TypeError("Astgenne the Lightchaser S3 requires a range");
            }

            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(level.duration),
                range,
                attack: value(blackboard, "atk"),
                intervalDeltaTicks: value(blackboard, "base_attack_time") * TICKS_PER_SECOND,
                maxTargets: value(blackboard, "attack@max_target"),
                share: value(blackboard, "attack@atk_share"),
            };

        default:
            throw new TypeError(`unsupported Astgenne the Lightchaser skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, trait, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_halo2", "uniequip_003_halo2"],
    );
    const modeling = talents.find((t) => t.key === "2");
    const analysis = talents.find((t) => t.key === "1");
    const full = talents.find((t) => t.key === "10_root");
    const recovery = talents.find((t) => t.key === "10");
    const enhance = talents.find((t) => t.key === "11_root");
    if (enhance?.rangeId === null) {
        throw new TypeError("arts enhancement requires a range");
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        slowTicks: secondsToTicks(value(trait, "sluggish")),
        modeling: modeling
            ? {
                  speed: value(modeling.blackboard, "attack_speed"),
                  limit: value(modeling.blackboard, "max_stack_cnt"),
                  attack: full ? value(full.blackboard, "atk") : 0,
              }
            : null,
        analysis: analysis
            ? {
                  initial: value(analysis.blackboard, "halo2_t_1[weak].damage_scale") - 1,
                  maximum: value(analysis.blackboard, "halo2_t_1[weak].damage_scale_max") - 1,
                  delayTicks: secondsToTicks(
                      value(analysis.blackboard, "halo2_t_1[weak].interval"),
                  ),
              }
            : null,
        recoverySpeed: recovery ? value(recovery.blackboard, "sp_recovery_per_sec") : 0,
        enhance: enhance
            ? {
                  range: parseRange(tables.ranges, enhance.rangeId),
                  ratio: value(enhance.blackboard, "damage_scale") - 1,
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
