import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Chain } from "../projectile.js";

export const operatorId = "char_472_pasngr";

function resolveChain(maxTargets: number, jumpMultiplier: number, sluggish: number): Chain {
    assertPositiveSafeInteger(maxTargets, "chain target count");

    return { maxTargets, jumpMultiplier, sluggishTicks: secondsToTicks(sluggish) };
}

function resolveSkill(
    { id, level }: SelectedSkill,
    chain: Chain,
    trait: Blackboard,
    tables: Tables,
) {
    const { cost, blackboard } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_pasngr_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "pasngr_s_1.atk_scale"),
                chain: resolveChain(
                    value(blackboard, "pasngr_s_1.max_target"),
                    trait.find((e) => e.key === "skill@pasngr_s_1.chain.atk_scale")?.value ?? 0.85,
                    value(blackboard, "pasngr_s_1.sluggish"),
                ),
            };

        case "skchr_pasngr_2": {
            const maxTargets = value(blackboard, "attack@max_target");
            assertPositiveSafeInteger(maxTargets, "Passenger S2 chain target count");

            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
                interval: value(blackboard, "base_attack_time"),
                forward: value(blackboard, "ability_range_forward_extend"),
                chain: { ...chain, maxTargets },
            };
        }

        case "skchr_pasngr_3": {
            if (level.range === null) {
                throw new TypeError("Passenger S3 requires a range");
            }

            const intervalTicks = secondsToTicks(value(blackboard, "interval"));
            assertPositiveSafeInteger(intervalTicks, "storm interval");

            return {
                ...base,
                type: "S3" as const,
                range: fromTiles(level.range, "RIGHT"),
                pulseRange: fromTiles(parseRange(tables.ranges, "x-1"), "RIGHT"),
                durationTicks: secondsToTicks(value(blackboard, "duration")),
                intervalTicks,
                scale: value(blackboard, "atk_scale"),
                chain: resolveChain(
                    value(blackboard, "chain.max_target"),
                    trait.find((e) => e.key === "skill@chain.atk_scale")?.value ?? 0.85,
                    trait.find((e) => e.key === "skill@sluggish")?.value ??
                        value(blackboard, "sluggish"),
                ),
            };
        }

        default:
            throw new TypeError(`unsupported Passenger skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_pasngr", "uniequip_003_pasngr", "uniequip_004_pasngr"],
    );
    const chain = resolveChain(
        value(trait, "attack@max_target"),
        trait.find((e) => e.key === "attack@chain.atk_scale")?.value ?? 0.85,
        value(trait, "attack@sluggish"),
    );
    const analysis = talents.find((t) => t.key === "1")?.blackboard;
    const lone = talents.find((t) => t.key === "2")?.blackboard;
    const recovery = talents.find((t) => t.key === "10")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        chain,
        skill: resolveSkill(skill, chain, trait, tables),
        analysis:
            analysis === undefined
                ? null
                : {
                      threshold: value(analysis, "hp_ratio"),
                      scale: value(analysis, "pasngr_t_1[enhance].damage_scale"),
                      durationTicks: secondsToTicks(
                          value(analysis, "pasngr_t_1[enhance].duration"),
                      ),
                  },
        lone:
            lone === undefined
                ? null
                : {
                      range: fromTiles(parseRange(tables.ranges, "x-5"), "RIGHT"),
                      attack: value(lone, "atk"),
                      recovery: recovery === undefined ? 0 : value(recovery, "sp_recovery_per_sec"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
