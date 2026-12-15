import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import * as isolation from "../isolation.js";

export const operatorId = "char_4065_judge";

const moduleX = "uniequip_002_judge";
const moduleY = "uniequip_003_judge";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, blackboard, duration, range } = level;

    switch (id) {
        case "skchr_judge_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                artsScale: value(blackboard, "atk_scale_2"),
                chargedScale: value(blackboard, "judge_s_1_enhance_checker.atk_scale"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        case "skchr_judge_2":
            if (range === null) {
                throw new TypeError("Penance S2 requires a pulse range");
            }

            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                range,
                shelter: value(blackboard, "damage_resistance"),
                attackScale: value(blackboard, "atk_scale"),
                barrierScale: 1 + value(blackboard, "shield_scale"),
            };

        case "skchr_judge_3":
            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "HIT"),
                durationTicks: secondsToTicks(duration),
                barrierRatio: value(blackboard, "hp_ratio"),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                attack: value(blackboard, "atk"),
                taunt: value(blackboard, "taunt_level"),
            };

        default:
            throw new TypeError(`unsupported Penance skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY],
    );
    const shield = talents.find((talent) => talent.key === "1")?.blackboard;
    if (shield === undefined) {
        throw new TypeError("Penance requires her barrier talent");
    }

    const thorns = talents.find((talent) => talent.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        blockedDamageScale: configuration.module?.id === moduleX ? value(trait, "damage_scale") : 1,
        isolation: configuration.module?.id === moduleY ? isolation.resolve(trait) : null,
        barrier: {
            initial: value(shield, "born_hp_ratio"),
            perKill: value(shield, "kill_hp_ratio"),
            limit: value(shield, "max_hp_ratio"),
        },
        reflectScale: thorns === undefined ? null : value(thorns, "atk_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
