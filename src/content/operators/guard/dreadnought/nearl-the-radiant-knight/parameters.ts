import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { ModuleStage } from "../../../common/parameters/module.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Talent } from "../../../common/parameters/talent.js";
import { resolveRebirth } from "../module.js";
import { resolve as resolveSword } from "./summons/blazing-sun/parameters.js";

export const operatorId = "char_1014_nearl2";

const moduleX = "uniequip_002_nearl2";
const moduleY = "uniequip_003_nearl2";

function pulse(talent: Talent | undefined, tables: Tables) {
    if (talent === undefined) {
        return null;
    }
    if (talent.rangeId === null) {
        throw new TypeError("Nearl's pulse needs a range");
    }

    return {
        range: parseRange(tables.ranges, talent.rangeId),
        scale: value(talent.blackboard, "atk_scale"),
        stunTicks: secondsToTicks(value(talent.blackboard, "stun")),
    };
}

function resolveSkill(
    { id, level }: SelectedSkill,
    configuration: Configuration & SkillSelection,
    tables: Tables,
    module: ModuleStage | null,
) {
    const { blackboard, cost, duration, range } = level;
    const attack = value(blackboard, "atk");

    switch (id) {
        case "skchr_nearl2_1":
            if (range === null) {
                throw new TypeError("Nearl S1 needs a range");
            }

            return {
                type: "S1" as const,
                id,
                cost,
                attack,
                range,
                sp: resolveSp(level, "TIME"),
                speed: value(blackboard, "attack_speed"),
            };

        case "skchr_nearl2_2":
            return {
                type: "S2" as const,
                id,
                cost,
                attack,
                sp: resolveSp(level, null),
                durationTicks: secondsToTicks(duration),
                shields: value(blackboard, "times"),
                redeployScale: value(blackboard, "respawn_time"),
                comboScale: value(blackboard, "nearl2_s_2[withdraw][combo].respawn_time"),
            };

        case "skchr_nearl2_3":
            if (range === null) {
                throw new TypeError("Nearl S3 needs a range");
            }

            return {
                type: "S3" as const,
                id,
                cost,
                attack,
                range,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                defense: value(blackboard, "def"),
                sword: resolveSword(configuration, tables, module),
            };

        default:
            throw new TypeError(`unsupported Radiant Knight skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, [moduleX, moduleY]);
    const dawn = talents.find(({ key }) => key === "2");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill, configuration, tables, module),
        appearance: pulse(
            talents.find(({ key }) => key === "1"),
            tables,
        ),
        penetration: dawn === undefined ? 0 : value(dawn.blackboard, "def_penetrate"),
        blockedScale: configuration.module?.id === moduleX ? value(trait, "atk_scale") : null,
        rebirth:
            configuration.module?.id === moduleY
                ? {
                      ...resolveRebirth(trait),
                      pulse: pulse(
                          talents.find(({ key }) => key === "11"),
                          tables,
                      ),
                  }
                : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
