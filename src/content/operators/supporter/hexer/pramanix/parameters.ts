import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_174_slbell";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, duration, cost } = level;
    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
    };

    switch (id) {
        case "skchr_slbell_1":
            return {
                ...base,
                type: "S1" as const,
                speed: value(blackboard, "attack_speed"),
                targets: value(blackboard, "attack@max_target"),
            };

        case "skchr_slbell_2":
            return {
                ...base,
                type: "S2" as const,
                defense: value(blackboard, "def"),
                resistance: value(blackboard, "magic_resistance"),
            };

        default:
            throw new TypeError(`unsupported Pramanix skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_slbell"]);
    const fragile = talents.find((entry) => entry.key === "1");
    const double = talents.find((entry) => entry.key === "2");

    return {
        attributes,
        groupTags,
        position,
        range,
        talent:
            fragile === undefined
                ? null
                : {
                      threshold: value(fragile.blackboard, "hp_ratio"),
                      ratio: value(fragile.blackboard, "damage_scale") - 1,
                  },
        targets: double === undefined ? 1 : value(double.blackboard, "attack@max_target"),
        cold:
            module !== null && module.level > 1 && double !== undefined
                ? {
                      chance: value(double.blackboard, "prob"),
                      ticks: secondsToTicks(value(double.blackboard, "cold")),
                  }
                : null,
        module:
            module === null
                ? null
                : {
                      reduction: -value(trait, "atk"),
                      durationTicks: secondsToTicks(value(trait, "duration")),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
