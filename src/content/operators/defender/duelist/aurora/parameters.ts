import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_422_aurora";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_aurora_1":
            return {
                ...base,
                type: "S1" as const,
                durationTicks: secondsToTicks(duration),
                defense: value(blackboard, "def"),
                blockCapacity: value(blackboard, "block_cnt"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
                resistanceRatio: -value(blackboard, "one_minus_status_resistance"),
            };

        case "skchr_aurora_2":
            return {
                ...base,
                type: "S2" as const,
                attack: value(blackboard, "atk"),
                interval: value(blackboard, "base_attack_time"),
                coldTicks: secondsToTicks(value(blackboard, "attack@cold")),
                frozenScale: value(blackboard, "atk_scale"),
            };

        default:
            throw new TypeError(`unsupported Aurora skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_aurora"]);
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        nonblockingRecovery: module === null ? null : value(trait, "sp_recover_ratio"),
        talent:
            talent === undefined
                ? null
                : {
                      spRatio: value(talent.blackboard, "sp_ratio"),
                      recoveryRatio: value(
                          talent.blackboard,
                          "hp_recovery_per_sec_by_max_hp_ratio",
                      ),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
