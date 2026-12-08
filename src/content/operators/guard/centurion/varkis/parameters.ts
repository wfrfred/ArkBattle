import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_4166_varkis";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_varkis"],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const { blackboard, cost, duration } = skill.level;
    const base = { id: skill.id, cost };

    switch (skill.id) {
        case "skchr_varkis_1":
        case "skchr_varkis_2":
            return {
                attributes,
                groupTags,
                position,
                range,
                talentScale:
                    talent === undefined ? 1 : value(talent.blackboard, "talent_atk_scale"),
                protection:
                    configuration.module === null
                        ? null
                        : {
                              threshold: value(trait, "hp_ratio"),
                              reduction: value(trait, "damage_resistance"),
                          },
                skill:
                    skill.id === "skchr_varkis_1"
                        ? {
                              ...base,
                              type: "S1" as const,
                              sp: resolveSp(skill.level, "ACTION"),
                              attackScale: value(blackboard, "atk_scale"),
                          }
                        : {
                              ...base,
                              type: "S2" as const,
                              sp: resolveSp(skill.level, "TIME"),
                              durationTicks: secondsToTicks(duration),
                              attackScale: value(blackboard, "attack@s2_atk_scale"),
                              healingRatio: value(blackboard, "attack@hp_ratio"),
                              shieldRatio: value(blackboard, "max_hp_ratio"),
                              decay: value(blackboard, "dynamic_dec_per_sec"),
                          },
            };

        default:
            throw new TypeError(`unsupported Varkis skill ${skill.id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
