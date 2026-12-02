import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_237_gravel";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, trait, module, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_gravel"],
    );
    const { id, level } = skill;
    const { trigger, cost, blackboard } = level;
    if (id !== "skchr_gravel_1" && id !== "skchr_gravel_2") {
        throw new TypeError(`unsupported Gravel skill ${id}`);
    }
    if (trigger !== "PASSIVE" || cost !== 0) {
        throw new TypeError("Gravel requires a passive deployment skill");
    }

    const talent = talents.find((talent) => talent.key === "1" || talent.key === "1+");
    const vassal = talents.find((talent) => talent.key === "10");

    return {
        attributes: {
            ...attributes,
            cost: attributes.cost + (talent === undefined ? 0 : value(talent.blackboard, "cost")),
        },
        groupTags,
        range,
        aura:
            talent?.key === "1+"
                ? {
                      defense: value(talent.blackboard, "def"),
                      maxCost: value(talent.blackboard, "cond.cost"),
                  }
                : null,
        refundRate: module === null ? null : value(trait, "withdraw_cost_recover_ratio"),
        redeployReduction:
            vassal === undefined
                ? 0
                : secondsToTicks(value(vassal.blackboard, "remaining_respawn_time")),
        skill: {
            id,
            durationTicks: secondsToTicks(value(blackboard, "duration")),
            effect:
                id === "skchr_gravel_1"
                    ? { type: "DEFENSE" as const, ratio: value(blackboard, "def") }
                    : { type: "BARRIER" as const, ratio: value(blackboard, "hp_ratio") },
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
