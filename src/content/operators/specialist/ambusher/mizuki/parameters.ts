import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveSlowScale } from "../module.js";

export const operatorId = "char_437_mizuki";

const moduleX = "uniequip_002_mizuki";
const moduleY = "uniequip_003_mizuki";
const moduleISW = "uniequip_004_mizuki";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const common = { id, sp: resolveSp(level, "TIME"), cost };

    switch (id) {
        case "skchr_mizuki_1":
            return {
                ...common,
                type: "S1" as const,
                attackScale: value(blackboard, "atk_scale"),
                talentScale: value(blackboard, "talent_scale"),
            };

        case "skchr_mizuki_2":
            return {
                ...common,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                extraTargets: value(blackboard, "attack@max_target"),
                bindTicks: secondsToTicks(value(blackboard, "attack@unmovable")),
            };

        case "skchr_mizuki_3":
            if (range === null) {
                throw new TypeError("missing Mizuki S3 range");
            }

            return {
                ...common,
                type: "S3" as const,
                range,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                extraTargets: value(blackboard, "attack@max_target"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
                lossRatio: value(blackboard, "attack@hp_ratio"),
            };

        default:
            throw new TypeError(`unknown Mizuki skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY, moduleISW],
    );
    const first = talents.find((entry) => entry.key === "1");
    const second = talents.find((entry) => entry.key === "2");
    if (first === undefined || (configuration.elite === 2 && second === undefined)) {
        throw new TypeError("missing Mizuki talent");
    }

    const module = configuration.module;
    let healRatio = null;
    if (module?.id === moduleY && module.level >= 2) {
        const healing = talents.find((entry) => entry.key === "10");
        if (healing === undefined) {
            throw new TypeError("missing Mizuki kill recovery");
        }

        healRatio = value(healing.blackboard, "hp_ratio");
    }

    return {
        attributes,
        range,
        groupTags,
        position,
        skill: resolveSkill(skill),
        dodgeChance: value(trait, "prob"),
        slowScale: module?.id === moduleX ? resolveSlowScale(talents) : null,
        healRatio,
        trauma: {
            scale: value(first.blackboard, "attack@mizuki_t_1.atk_scale"),
            targets: value(first.blackboard, "attack@max_target"),
        },
        countertransference:
            second === undefined
                ? null
                : {
                      threshold: value(second.blackboard, "hp_ratio"),
                      attack: value(second.blackboard, "atk"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
