import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_350_surtr";

const x = "uniequip_002_surtr";
const y = "uniequip_003_surtr";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, blackboard: board } = level;
    if (id === "skchr_surtr_1") {
        return {
            type: "S1" as const,
            id,
            cost,
            sp: resolveSp(level, "ACTION"),
            scale: value(board, "atk_scale"),
        };
    }

    const common = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        attack: value(board, "atk"),
        forward: value(board, "ability_range_forward_extend"),
        targets: value(board, "attack@max_target"),
    };

    switch (id) {
        case "skchr_surtr_2":
            return {
                type: "S2" as const,
                ...common,
                durationTicks: secondsToTicks(level.duration),
                scale: value(board, "attack@surtr_s_2[critical].atk_scale"),
            };

        case "skchr_surtr_3":
            return {
                type: "S3" as const,
                ...common,
                maxHp: value(board, "max_hp"),
                intervalTicks: secondsToTicks(value(board, "interval")),
                lossPerTick: value(board, "hp_ratio") / TICKS_PER_SECOND,
                rampTicks: secondsToTicks(value(board, "duration")),
            };

        default:
            throw new TypeError(`unsupported Surtr skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [x, y],
    );
    const penetration = talents.find((entry) => entry.key === "1");
    const remnant = talents.find((entry) => entry.key === "2");
    const { module } = configuration;

    return {
        attributes,
        position,
        groupTags,
        range,
        skill: resolveSkill(skill),
        penetration:
            penetration === undefined
                ? 0
                : value(penetration.blackboard, "magic_resist_penetrate_fixed"),
        remnant:
            remnant === undefined
                ? null
                : {
                      ticks: secondsToTicks(
                          value(remnant.blackboard, "surtr_t_2[withdraw].interval"),
                      ),
                      speed:
                          module?.id === y && module.level >= 2
                              ? value(remnant.blackboard, "surtr_t_2[withdraw].attack_speed")
                              : null,
                  },
        freeSpeed: module?.id === x ? value(trait, "attack_speed") : 0,
        fragile: module?.id === y ? value(trait, "damage_scale") - 1 : 0,
    };
}

export type Parameters = ReturnType<typeof resolve>;
