import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_4226_veen";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        position,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables, ["uniequip_002_veen"]);
    const { blackboard: bb, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    function skill() {
        switch (id) {
            case "skchr_veen_1":
                return {
                    ...base,
                    type: "S1" as const,
                    durationTicks: secondsToTicks(duration),
                    speed: value(bb, "attack_speed"),
                };

            case "skchr_veen_2": {
                const prefix = "attack@veen_s_2_buff[stack].";

                return {
                    ...base,
                    type: "S2" as const,
                    durationTicks: secondsToTicks(duration),
                    intervalTicks: value(bb, "base_attack_time") * TICKS_PER_SECOND,
                    attack: value(bb, prefix + "atk"),
                    speed: value(bb, prefix + "attack_speed"),
                    limit: value(bb, prefix + "max_stack_cnt"),
                };
            }

            case "skchr_veen_3":
                return {
                    ...base,
                    type: "S3" as const,
                    speed: value(bb, "attack_speed"),
                    ammo: value(bb, "attack@trigger_time"),
                    first: value(bb, "attack@base_atk_scale"),
                    bounce: value(bb, "attack@bounce_atk_scale"),
                    mergeHits: value(bb, "merge_hit_cnt"),
                };

            default:
                throw new TypeError("unsupported Viy skill");
        }
    }

    const first = talents.find((t) => t.key === "1")!.blackboard;
    const second = talents.find((t) => t.key === "2")?.blackboard;
    const equipment = talents.find((t) => t.key === "10_root")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: skill(),
        capacity: value(trait, "times"),
        merge: value(trait, "merge_cnt"),
        attack: value(first, "atk"),
        speed: value(first, "attack_speed"),
        moduleSpeed: equipment ? value(equipment, "attack_speed") : 0,
        art: second
            ? {
                  durationTicks: secondsToTicks(value(second, "attack@duration")),
                  power: value(second, "attack@value"),
                  limit: value(second, "attack@max_stack_cnt"),
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
