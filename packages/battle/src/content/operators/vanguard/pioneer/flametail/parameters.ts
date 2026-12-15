import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Talent } from "../../../common/parameters/talent.js";

export const operatorId = "char_420_flamtl";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME"), dp: value(blackboard, "cost") };

    switch (id) {
        case "skchr_flamtl_1":
            return { ...base, type: "S1" as const };

        case "skchr_flamtl_2":
            if (range === null) {
                throw new TypeError("Flametail S2 requires a range");
            }

            return {
                ...base,
                type: "S2" as const,
                range,
                damageScale: value(blackboard, "atk_scale"),
                maxTargets: value(blackboard, "max_target"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
                dodgeChance: value(blackboard, "flamtl_s_2.prob"),
                dodgeTicks: secondsToTicks(value(blackboard, "flamtl_s_2.duration")),
            };

        case "skchr_flamtl_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                dodgeChance: value(blackboard, "prob"),
                intervalScale: value(blackboard, "base_attack_time"),
                blockCapacity: value(blackboard, "block_cnt"),
            };

        default:
            throw new TypeError(`unsupported Flametail skill ${id}`);
    }
}

function resolveModule(id: string, trait: Blackboard, talents: readonly Talent[]) {
    if (id === "uniequip_003_flamtl") {
        const refund = talents.find((entry) => entry.key === "10");

        return {
            type: "X" as const,
            attack: value(trait, "atk"),
            defense: value(trait, "def"),
            refundDp: refund === undefined ? null : value(refund.blackboard, "cost"),
        };
    }

    const firstCost = talents.find((entry) => entry.key === "20_root");
    if (firstCost === undefined) {
        throw new TypeError("Flametail SOL-Y requires its first deployment cost talent");
    }

    return { type: "Y" as const, firstCost: value(firstCost.blackboard, "runtime_cost") };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_flamtl", "uniequip_003_flamtl"],
    );
    const counter = talents.find((entry) => entry.key === "1" || entry.key === "1+");
    const teamDodge = talents.find((entry) => entry.key === "2");
    const scaleKey = "attack@atkscale_t1+.atk_scale";

    return {
        attributes,
        groupTags,
        position,
        range,
        module:
            configuration.module === null
                ? null
                : resolveModule(configuration.module.id, trait, talents),
        counter:
            counter === undefined
                ? null
                : {
                      multiTarget: counter.key === "1+",
                      damageScale: counter.blackboard.some((entry) => entry.key === scaleKey)
                          ? value(counter.blackboard, scaleKey)
                          : 1,
                  },
        teamDodge: teamDodge === undefined ? null : value(teamDodge.blackboard, "prob"),
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
