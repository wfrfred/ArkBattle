import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolvePlacement } from "../placement.js";

export const operatorId = "char_485_pallas";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;

    switch (id) {
        case "skchr_pallas_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
            };

        case "skchr_pallas_2":
            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
                forward: value(blackboard, "ability_range_forward_extend"),
                stunChance: value(blackboard, "attack@buff_prob"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
            };

        case "skchr_pallas_3":
            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
                targets: value(blackboard, "attack@max_target"),
                defense: value(blackboard, "attack@def"),
                block: value(blackboard, "attack@block_cnt"),
                peak: {
                    ratio: value(blackboard, "attack@peak_performance.hp_ratio"),
                    attack: value(blackboard, "attack@peak_performance.atk"),
                },
            };

        default:
            throw new TypeError(`unsupported Pallas skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_pallas", "uniequip_003_pallas"],
    );
    const hero = talents.find(({ key }) => key === "1");
    const goddess = talents.find(({ key }) => key === "2");

    return {
        attributes,
        range,
        groupTags,
        position: resolvePlacement(position, talents),
        front: parseRange(tables.ranges, "1-1"),
        unblockedScale: value(trait, "atk_scale"),
        hero:
            hero === undefined
                ? null
                : {
                      ratio: value(hero.blackboard, "peak_performance.hp_ratio"),
                      attack: value(hero.blackboard, "peak_performance.atk"),
                  },
        goddess:
            goddess === undefined
                ? null
                : {
                      local: value(goddess.blackboard, "value"),
                      global: goddess.blackboard.some(({ key }) => key === "pallas_e_t_2.value")
                          ? value(goddess.blackboard, "pallas_e_t_2.value")
                          : null,
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
