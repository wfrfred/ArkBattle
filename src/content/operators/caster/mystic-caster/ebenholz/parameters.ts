import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

import * as remnant from "./summons/parameters.js";

export const operatorId = "char_4046_ebnhlz";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        position,
        range,
        trait,
        talents,
        skill: { id, level },
    } = resolveStandard(operatorId, configuration, tables, [
        "uniequip_002_ebnhlz",
        "uniequip_003_ebnhlz",
        "uniequip_004_ebnhlz",
    ]);
    const { blackboard: bb, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    function skill() {
        switch (id) {
            case "skchr_ebnhlz_1":
                if (level.range === null) {
                    throw new TypeError("missing Ebenholz S1 range");
                }

                return {
                    ...base,
                    type: "S1" as const,
                    durationTicks: secondsToTicks(duration),
                    range: level.range,
                    interval: value(bb, "base_attack_time"),
                    scale: value(bb, "attack@atk_scale"),
                };

            case "skchr_ebnhlz_2":
                return {
                    ...base,
                    type: "S2" as const,
                    remnant: remnant.resolve(configuration, tables, necrosis),
                };

            case "skchr_ebnhlz_3":
                return {
                    ...base,
                    type: "S3" as const,
                    durationTicks: secondsToTicks(duration),
                    attack: value(bb, "atk"),
                    speed: value(bb, "attack_speed"),
                    talentMultiplier: value(bb, "talent_scale_multiplier"),
                };

            default:
                throw new TypeError("unsupported Ebenholz skill");
        }
    }

    const forte = talents.find((t) => t.key === "1")?.blackboard;
    const grace = talents.find((t) => t.key === "2")?.blackboard;
    const equipment = talents.find((t) => t.key === "10")?.blackboard;
    const necrosis = equipment?.find((x) => x.key === "ep_damage_ratio")?.value ?? null;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: skill(),
        capacity: value(trait, "times"),
        special: forte ? value(forte, "times_2") : 0,
        chargeScale: forte ? value(forte, "atk_scale") : 1,
        grace: grace
            ? {
                  radius: value(grace, "range_radius"),
                  solo: value(grace, "atk_scale"),
                  splash: grace.find((x) => x.key === "atk_scale_2")?.value ?? null,
                  element: grace.find((x) => x.key === "element_atk_scale")?.value ?? null,
              }
            : null,
        speed: equipment?.find((x) => x.key === "attack_speed")?.value ?? null,
        necrosis,
    };
}

export type Parameters = ReturnType<typeof resolve>;
