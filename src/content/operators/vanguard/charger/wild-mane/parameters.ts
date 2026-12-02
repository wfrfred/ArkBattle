import { secondsToTicks } from "../../../../../core/tick.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectTalents } from "../../../common/parameters/talent.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_496_wildmn";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, trait, module, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_wildmn"],
    );
    // X2/X3 replaces the displayed talent slot with the extra cooldown modifier;
    // the original talent program and its data remain active.
    const talent = selectTalents(
        record(tables.characters[operatorId], "Wild Mane record"),
        configuration,
        null,
    ).find((candidate) => candidate.key === "1");
    const cooldown = talents.find((candidate) => candidate.key === "11");
    const refund = talents.find((candidate) => candidate.key === "10");
    const { id, level } = skill;
    const { sp, trigger, cost, duration, blackboard, range: skillRange } = level;
    if (id !== "skchr_wildmn_1" && id !== "skchr_wildmn_2") {
        throw new TypeError(`unsupported Wild Mane skill ${id}`);
    }

    if (id === "skchr_wildmn_2" && skillRange === null) {
        throw new TypeError("Wild Mane charge requires range");
    }

    return {
        attributes: {
            ...attributes,
            redeployTime:
                attributes.redeployTime +
                (cooldown === undefined ? 0 : value(cooldown.blackboard, "respawn_time")),
        },
        groupTags,
        range,
        killDp: value(trait, "cost"),
        fullRefund:
            module !== null &&
            refund !== undefined &&
            value(refund.blackboard, "withdraw_cost_recover_ratio") === 1,
        talent:
            talent === undefined
                ? null
                : {
                      repeat: value(talent.blackboard, "flag") === 1,
                      perStack: value(talent.blackboard, "value"),
                      maxStacks: value(talent.blackboard, "max_stack_cnt"),
                  },
        skill: {
            id,
            sp,
            trigger,
            cost,
            durationTicks: secondsToTicks(duration),
            speed: id === "skchr_wildmn_1" ? value(blackboard, "attack_speed") : 0,
            charge:
                id === "skchr_wildmn_2"
                    ? {
                          attack: value(blackboard, "atk"),
                          force: value(blackboard, "attack@force"),
                          range: skillRange ?? [],
                      }
                    : null,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
