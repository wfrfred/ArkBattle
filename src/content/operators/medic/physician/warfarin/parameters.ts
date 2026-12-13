import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_171_bldsk";

function recovery(board: Blackboard, suffix: string) {
    return {
        self: value(board, `bldsk_t_1[self]${suffix}.sp`),
        ally: value(board, `bldsk_t_1[rand]${suffix}.sp`),
    };
}

function resolveTalent(board: Blackboard) {
    if (board.some(({ key }) => key === "bldsk_t_1[self][ex].sp")) {
        return { normal: recovery(board, "[no]"), elite: recovery(board, "[ex]") };
    }

    const amount = recovery(board, "");

    return { normal: amount, elite: amount };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_bldsk"],
    );
    const talent = talents.find(({ key }) => key === "1");
    const { id, level } = skill;
    const { cost, blackboard } = level;
    const base = {
        attributes,
        groupTags,
        position,
        range,
        talent: talent === undefined ? null : resolveTalent(talent.blackboard),
        lowHpHealing:
            trait.length === 0
                ? null
                : {
                      threshold: value(trait, "hp_ratio"),
                      scale: value(trait, "heal_scale"),
                      comparison: "LE" as const,
                  },
    };

    switch (id) {
        case "skchr_bldsk_1":
            return {
                ...base,
                skill: {
                    type: "S1" as const,
                    id,
                    cost,
                    sp: resolveSp(level, "ACTION"),
                    ratio: value(blackboard, "hp_ratio"),
                },
            };

        case "skchr_bldsk_2":
            return {
                ...base,
                skill: {
                    type: "S2" as const,
                    id,
                    cost,
                    sp: resolveSp(level, "TIME"),
                    attack: value(blackboard, "atk"),
                    loss: value(blackboard, "hp_ratio"),
                    intervalTicks: secondsToTicks(value(blackboard, "interval")),
                    durationTicks: secondsToTicks(value(blackboard, "duration")),
                },
            };

        default:
            throw new RangeError(`unsupported Warfarin skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
