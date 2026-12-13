import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveShelter } from "../module.js";
import { resolveBerserk } from "../talent.js";

export const operatorId = "char_188_helage";

const moduleX = "uniequip_002_helage";
const moduleY = "uniequip_003_helage";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard } = level;

    switch (id) {
        case "skchr_helage_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
            };

        case "skchr_helage_2":
            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                dodge: value(blackboard, "prob"),
            };

        case "skchr_helage_3":
            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                forward: value(blackboard, "ability_range_forward_extend"),
                targets: value(blackboard, "attack@max_target"),
            };

        default:
            throw new TypeError(`unknown Hellagur skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY],
    );
    const { module } = configuration;
    const speed = talents.find((entry) => entry.key === "1")?.blackboard;
    const recovery = talents.find((entry) => entry.key === "2")?.blackboard;
    const extra = talents.find((entry) => entry.key === "10")?.blackboard;
    if (speed === undefined || (configuration.elite === 2 && recovery === undefined)) {
        throw new TypeError("missing Hellagur talent");
    }
    if (extra === undefined && module !== null && (module.id === moduleX || module.level >= 2)) {
        throw new TypeError("missing Hellagur module talent");
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        heal: value(trait, "value"),
        berserk: resolveBerserk(speed),
        recovery:
            recovery === undefined
                ? null
                : {
                      speed: value(recovery, "hp_recovery_per_sec"),
                      threshold:
                          module?.id === moduleY && extra !== undefined
                              ? value(extra, "hp_ratio")
                              : null,
                  },
        shelter: module?.id === moduleX && extra !== undefined ? resolveShelter(extra) : null,
        lastStand: module?.id === moduleY ? value(trait, "hp_ratio") : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
