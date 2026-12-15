import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveRebirth } from "../module.js";

export const operatorId = "char_263_skadi";

const moduleX = "uniequip_003_skadi";
const moduleY = "uniequip_002_skadi";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const attack = value(blackboard, "atk");

    switch (id) {
        case "skcom_quickattack[3]":
            return {
                type: "S1" as const,
                id,
                cost,
                attack,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                speed: value(blackboard, "attack_speed"),
            };

        case "skchr_skadi_2":
            return {
                type: "S2" as const,
                id,
                cost,
                attack,
                sp: resolveSp(level, null),
                durationTicks: secondsToTicks(value(blackboard, "duration")),
            };

        case "skchr_skadi_3":
            return {
                type: "S3" as const,
                id,
                cost,
                attack,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                defense: value(blackboard, "def"),
                maxHp: value(blackboard, "max_hp"),
            };

        default:
            throw new TypeError(`unsupported Skadi skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY],
    );
    const abyssal = talents.find(({ key }) => key === "1");
    const swift = talents.find(({ key }) => key === "2");
    const module = configuration.module;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        abyssal:
            abyssal === undefined
                ? null
                : {
                      attack: value(abyssal.blackboard, "atk"),
                      maxHp:
                          module?.id === moduleY && module.level >= 2
                              ? value(abyssal.blackboard, "max_hp")
                              : 0,
                  },
        redeployAdjustment: swift === undefined ? 0 : value(swift.blackboard, "respawn_time"),
        blockedScale: module?.id === moduleX ? value(trait, "atk_scale") : null,
        rebirth: module?.id === moduleY ? resolveRebirth(trait) : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
