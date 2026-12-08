import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { value } from "../../../../../data/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { RefundLimit } from "../trait.js";

export const operatorId = "char_1036_fang2";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;

    switch (id) {
        case "skchr_fang2_1":
            return {
                id,
                type: "S1" as const,
                cost,
                sp: resolveSp(level, "TIME"),
                attackScale: value(blackboard, "atk_scale"),
                extraKillDp: value(blackboard, "cost"),
            };

        case "skchr_fang2_2":
            return {
                id,
                type: "S2" as const,
                sp: resolveSp(level, null),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                block: value(blackboard, "block_cnt"),
            };

        default:
            throw new TypeError(`unsupported Fang the Fire-sharpened skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, trait, module, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_fang2"],
    );
    const refundLimit: RefundLimit = module === null ? "BASE_COST" : "DEPLOYMENT_COST";
    if (module !== null) {
        const refund = talents.find((entry) => entry.key === "10");
        if (refund === undefined || value(refund.blackboard, "withdraw_cost_recover_ratio") !== 1) {
            throw new TypeError("unsupported Fang the Fire-sharpened module refund talent");
        }
    }

    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        range,
        killDp: value(trait, "cost"),
        refundLimit,
        talent:
            talent === undefined
                ? null
                : {
                      first: value(talent.blackboard, "runtime_cost"),
                      next: value(talent.blackboard, "value"),
                  },
        skill: resolveSkill(skill),
    };
}

export type Parameters = ReturnType<typeof resolve>;
