import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_135_halo";

function resolveSkill({ id, level }: SelectedSkill, jumpMultiplier: number) {
    const { cost, duration, blackboard } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_halo_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "atk_scale"),
                maxRoots: value(blackboard, "max_target"),
                chain: {
                    maxTargets: value(blackboard, "chain.max_target"),
                    jumpMultiplier,
                    sluggishTicks: secondsToTicks(value(blackboard, "sluggish")),
                },
            };

        case "skchr_halo_2":
            if (level.range === null) {
                throw new TypeError("Astgenne S2 requires a range");
            }

            return {
                ...base,
                type: "S2" as const,
                range: level.range,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                maxRoots: value(blackboard, "attack@max_target"),
            };

        default:
            throw new TypeError(`unsupported Astgenne skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, talents, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_halo"],
    );

    const talent = talents.find((entry) => entry.key === "1");
    const attackJumpMultiplier = module === null ? 0.85 : value(trait, "attack@chain.atk_scale");
    const skillJumpMultiplier = module === null ? 0.85 : value(trait, "skill@chain.atk_scale");
    const result = {
        attributes,
        groupTags,
        range,
        chain: {
            maxTargets: value(trait, "attack@chain.max_target"),
            jumpMultiplier: attackJumpMultiplier,
            sluggishTicks: secondsToTicks(value(trait, "attack@sluggish")),
        },
        skill: resolveSkill(skill, skillJumpMultiplier),
        talent:
            talent === undefined
                ? null
                : {
                      interval: secondsToTicks(value(talent.blackboard, "interval")),
                      maxStacks: value(talent.blackboard, "max_stack_cnt"),
                      speed: value(talent.blackboard, "attack_speed"),
                  },
    };

    assertPositiveSafeInteger(result.chain.maxTargets, "chain target count");
    assertPositiveSafeInteger(result.skill.maxRoots, "chain root count");

    if (result.skill.type === "S1") {
        assertPositiveSafeInteger(result.skill.chain.maxTargets, "chain skill target count");
    }
    if (result.talent !== null) {
        assertPositiveSafeInteger(result.talent.maxStacks, "talent maximum stacks");
        assertPositiveSafeInteger(result.talent.interval, "talent interval ticks");
    }

    return result;
}

export type Parameters = ReturnType<typeof resolve>;
