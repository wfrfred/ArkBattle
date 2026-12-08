import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectSkill, resolveSp } from "../../../common/parameters/skill.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";

export const operatorId = "char_311_mudrok";

const moduleX = "uniequip_002_mudrok";

function resolveSkill({ id, level }: ReturnType<typeof selectSkill>) {
    const { range, cost, duration, blackboard } = level;

    switch (id) {
        case "skcom_def_up[3]":
            return {
                type: "S1" as const,
                id,
                sp: resolveSp(level, "TIME"),
                cost,
                durationTicks: secondsToTicks(duration),
                defense: value(blackboard, "def"),
            };

        case "skchr_mudrok_2":
            if (range === null) {
                throw new TypeError("Mudrock content requires a range for her second skill");
            }

            return {
                type: "S2" as const,
                id,
                range,
                sp: resolveSp(level, "HIT"),
                cost,
                attackScale: value(blackboard, "atk_scale"),
                healRatio: value(blackboard, "hp_ratio"),
                stunChance: value(blackboard, "buff_prob"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        case "skchr_mudrok_3": {
            if (range === null) {
                throw new TypeError("Mudrock content requires a range for her third skill");
            }

            const shelterTicks = secondsToTicks(value(blackboard, "sleep"));
            const durationTicks = secondsToTicks(duration);
            if (shelterTicks + secondsToTicks(value(blackboard, "awake")) !== durationTicks) {
                throw new TypeError("Mudrock S3 phases must cover the skill duration");
            }

            return {
                type: "S3" as const,
                id,
                range,
                sp: resolveSp(level, "TIME"),
                cost,
                durationTicks,
                shelterTicks,
                moveSpeed: value(blackboard, "move_speed"),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                interval: value(blackboard, "base_attack_time"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };
        }

        default:
            throw new TypeError(`unsupported Mudrock skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const {
        attributes,
        groupTags,
        position,
        range,
        skill,
        talents,
        trait,
        module: stage,
    } = resolveStandard(operatorId, configuration, tables, [moduleX]);
    const shield = talents.find((talent) => talent.key === "1")?.blackboard;
    if (shield === undefined) {
        throw new TypeError("Mudrock content requires her shield talent");
    }

    const sarkaz = talents.find((talent) => talent.key === "2")?.blackboard;

    return {
        groupTags,
        position,
        attributes,
        normalAttack: { range },
        skill: resolveSkill(skill),
        blockedDamageScale: stage === null ? 1 : value(trait, "damage_scale"),
        shield: {
            interval: secondsToTicks(value(shield, "interval")),
            initialLayers: value(shield, "times"),
            capacity: value(shield, "max_times"),
            healRatio: value(shield, "hp_ratio"),
            extraSp: stage !== null && stage.level >= 2 ? value(shield, "sp") : 0,
        },
        sarkazResistance: sarkaz === undefined ? 0 : value(sarkaz, "damage_resistance"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
