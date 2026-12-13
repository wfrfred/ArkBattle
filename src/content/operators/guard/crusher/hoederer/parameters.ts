import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_4088_hodrer";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;

    switch (id) {
        case "skchr_hodrer_1":
            return {
                id,
                cost,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
                healRatio: value(blackboard, "hp_ratio"),
            };

        case "skchr_hodrer_2":
            return {
                id,
                cost,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                attack: value(blackboard, "atk"),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                block: value(blackboard, "block_cnt"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
            };

        case "skchr_hodrer_3":
            return {
                id,
                cost,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
                maxHp: value(blackboard, "max_hp"),
                forward: value(blackboard, "ability_range_forward_extend"),
                healRatio: value(blackboard, "attack@hp_ratio"),
                stunChance: value(blackboard, "attack@buff_prob"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
                loss: value(blackboard, "attack@value"),
                burn: value(blackboard, "attack@damage"),
            };

        default:
            throw new TypeError(`unsupported Hoederer skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_hodrer", "uniequip_003_hodrer"],
    );
    const edge = talents.find((t) => t.key === "1")?.blackboard;
    const cloak = talents.find((t) => t.key === "2");
    const mark = talents.find((t) => t.key === "10_root");
    if (cloak?.rangeId === null) {
        throw new TypeError("missing Hoederer cloak range");
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        module: resolveModule(trait),
        skill: resolveSkill(skill),
        edge: edge
            ? {
                  normal: value(edge, "atk_scale_2"),
                  controlled: value(edge, "atk_scale"),
              }
            : null,
        cloak: cloak
            ? {
                  range: parseRange(tables.ranges, cloak.rangeId),
                  shelter: value(cloak.blackboard, "damage_resistance"),
                  physicalScale: cloak.blackboard.some((entry) => entry.key === "damage_scale")
                      ? value(cloak.blackboard, "damage_scale")
                      : null,
              }
            : null,
        firstStunTicks: mark ? secondsToTicks(value(mark.blackboard, "stun")) : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S1 = Extract<Parameters["skill"], { type: "S1" }>;

export type S2 = Extract<Parameters["skill"], { type: "S2" }>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
