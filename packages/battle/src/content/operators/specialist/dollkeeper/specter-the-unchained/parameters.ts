import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_1023_ghost2";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const standard = resolveStandard(operatorId, configuration, tables, [
        "uniequip_002_ghost2",
        "uniequip_003_ghost2",
        "uniequip_004_ghost2",
    ]);
    const { id, level } = standard.skill;
    const { blackboard, cost, duration } = level;
    const timed = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
    };
    const skill = (() => {
        switch (id) {
            case "skchr_ghost2_1":
                return { ...timed, type: "S1" as const };

            case "skchr_ghost2_2":
                return { ...timed, type: "S2" as const, speed: value(blackboard, "attack_speed") };

            case "skchr_ghost2_3":
                return {
                    ...timed,
                    type: "S3" as const,
                    maxHp: value(blackboard, "max_hp"),
                    intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                    extraScale: value(blackboard, "attack@atk_scale_ex"),
                    lossRatio: value(blackboard, "attack@hp_ratio"),
                };

            default:
                throw new TypeError(`unsupported Specter the Unchained skill ${id}`);
        }
    })();
    const doll = standard.talents.find((talent) => talent.key === "1");
    if (!doll?.rangeId) {
        throw new TypeError("missing Specter the Unchained doll talent");
    }

    const abyssal = standard.talents.find((talent) => talent.key === "2");
    const recovery = standard.talents.find((talent) => talent.key === "10");

    return {
        attributes: standard.attributes,
        groupTags: standard.groupTags,
        position: standard.position,
        range: standard.range,
        area: parseRange(tables.ranges, doll.rangeId),
        doll: {
            durationTicks: secondsToTicks(value(standard.trait, "duration")),
            attackBonus: value(standard.trait, "atk"),
            maxHpBonus: value(standard.trait, "max_hp"),
            speedScale: 1 + value(doll.blackboard, "move_speed"),
            damageScale: value(doll.blackboard, "atk_scale"),
            returnSp: recovery ? value(recovery.blackboard, "sp") : 0,
        },
        abyssal: abyssal
            ? {
                  maxHp: value(abyssal.blackboard, "max_hp"),
                  recovery:
                      abyssal.blackboard.find((entry) => entry.key === "sp_recovery_per_sec")
                          ?.value ?? 0,
              }
            : null,
        skill,
    };
}

export type Parameters = ReturnType<typeof resolve>;
