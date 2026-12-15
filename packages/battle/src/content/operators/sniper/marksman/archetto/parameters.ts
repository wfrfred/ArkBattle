import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_332_archet";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "ACTION") };

    switch (id) {
        case "skchr_archet_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "atk_scale"),
                secondaryScale: value(blackboard, "atk_scale_2"),
                secondaryCount: value(blackboard, "max_target") - 1,
            };

        case "skchr_archet_2":
            return {
                ...base,
                type: "S2" as const,
                scale: value(blackboard, "atk_scale"),
                hits: value(blackboard, "times"),
            };

        case "skchr_archet_3":
            return {
                ...base,
                type: "S3" as const,
                attack: value(blackboard, "atk"),
                forward: value(blackboard, "ability_range_forward_extend"),
                targets: value(blackboard, "attack@max_target"),
                times: value(blackboard, "attack@times"),
                durationTicks: secondsToTicks(duration),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, range, groupTags, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_archet", "uniequip_003_archet", "uniequip_004_archet"],
    );
    const tactics = talents.find((t) => t.key === "1")?.blackboard;
    const shield = talents.find((t) => t.key === "2")?.blackboard;
    const extra = talents.find((t) => t.key === "10")?.blackboard;
    const marX = configuration.module?.id === "uniequip_003_archet";

    return {
        attributes,
        position,
        range,
        groupTags,
        skill: resolveSkill(skill),
        airScale: marX ? value(trait, "atk_scale") : 1,
        groundSpeed:
            extra !== undefined && configuration.module?.id === "uniequip_002_archet"
                ? value(extra, "attack_speed")
                : 0,
        tactics:
            tactics === undefined
                ? null
                : {
                      amount: value(tactics, "sp"),
                      interval: value(tactics, "interval"),
                      plus:
                          extra !== undefined && marX
                              ? { interval: value(extra, "interval"), amount: value(extra, "sp") }
                              : null,
                  },
        shield:
            shield === undefined
                ? null
                : {
                      recovery: value(shield, "sp"),
                      deployment:
                          shield.find((entry) => entry.key === "archet_e_t_2.sp")?.value ?? 0,
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
