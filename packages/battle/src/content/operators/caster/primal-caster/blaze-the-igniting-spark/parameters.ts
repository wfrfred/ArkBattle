import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_1040_blaze2";

const x = "uniequip_002_blaze2";
const y = "uniequip_003_blaze2";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const base = { id, sp: resolveSp(level, "TIME"), cost };
    if (id === "skchr_blaze2_1") {
        return {
            ...base,
            type: "S1" as const,
            scale: value(blackboard, "atk_scale"),
            epRatio: value(blackboard, "element_multiplier"),
            radius: value(blackboard, "range_radius"),
            durationTicks: secondsToTicks(value(blackboard, "max_duration")),
            intervalTicks: secondsToTicks(value(blackboard, "interval")),
        };
    }

    if (range === null) {
        throw new RangeError(`missing range for ${id}`);
    }

    const mode = {
        ...base,
        range,
        attack: value(blackboard, "atk"),
        intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
    };

    switch (id) {
        case "skchr_blaze2_2":
            return {
                ...mode,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                maxTargets: value(blackboard, "attack@max_target"),
                loss: value(blackboard, "attack@hp_ratio"),
                scale: value(blackboard, "atk_scale"),
                epRatio: value(blackboard, "element_damage_scale"),
                speed: value(blackboard, "move_speed"),
            };

        case "skchr_blaze2_3":
            return {
                ...mode,
                type: "S3" as const,
                ammo: value(blackboard, "attack@trigger_time"),
                scale: value(blackboard, "attack@atk_scale"),
                loss: value(blackboard, "lose_hp_scale"),
                grant: value(blackboard, "ammo_recover"),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [x, y],
    );
    const board = (key: string) => talents.find((t) => t.key === key)?.blackboard;
    const ignition = board("1");
    const rekindle = board("2");
    const bonus = board("10");
    const inverse = board("11_root");
    const module = configuration.module?.id;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        burstScale: module === x ? value(trait, "damage_scale") : 1,
        spRecovery: module === y ? value(bonus!, "sp_recovery_per_sec") : 0,
        ignition:
            ignition === undefined
                ? null
                : {
                      scale: value(ignition, "ep_damage_scale"),
                      healing: value(ignition, "hp_ratio"),
                      boost:
                          module === x && bonus !== undefined
                              ? {
                                    attack: value(bonus, "atk"),
                                    durationTicks: secondsToTicks(value(bonus, "duration")),
                                }
                              : null,
                  },
        rekindle:
            rekindle === undefined
                ? null
                : {
                      recovery: value(rekindle, "hp_recovery_per_sec_by_max_hp_ratio"),
                      stunTicks: secondsToTicks(value(rekindle, "stun")),
                      barrier: value(rekindle, "dynamic"),
                      inverse:
                          inverse === undefined
                              ? null
                              : {
                                    scale: value(inverse, "damage_scale"),
                                    epRatio: value(inverse, "ep_damage_ratio"),
                                    sp: value(inverse, "sp"),
                                },
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
