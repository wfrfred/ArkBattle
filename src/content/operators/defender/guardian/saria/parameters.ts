import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveFirstAid } from "../first-aid.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_202_demkni";

function resolveSkill(skill: SelectedSkill) {
    const { id, level } = skill;
    if (id === "skchr_demkni_1") {
        return resolveFirstAid(skill);
    }

    const { range, blackboard, cost } = level;
    if (range === null) {
        throw new TypeError("Saria requires a skill range");
    }

    const base = { id, range, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_demkni_2":
            return { ...base, type: "S2" as const, scale: value(blackboard, "heal_scale") };

        case "skchr_demkni_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(level.duration),
                scale: value(blackboard, "attack@heal_scale"),
                speed: value(blackboard, "demkni_s_3.move_speed"),
                artsScale: value(blackboard, "demkni_s_3.damage_scale"),
            };

        default:
            throw new TypeError(`unsupported Saria skill ${id}`);
    }
}

function resolveRecovery(board: Blackboard | undefined) {
    if (board === undefined) {
        return null;
    }
    if (board.some(({ key }) => key === "demkni_e_sp.sp")) {
        return {
            amount: value(board, "demkni_e_sp.sp"),
            rhine: value(board, "demkni_e_sp[rhine].sp"),
        };
    }

    const amount = value(board, "sp");

    return { amount, rhine: amount };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_demkni", "uniequip_003_demkni"],
    );
    const suit = talents.find((entry) => entry.key === "1")?.blackboard;
    const recovery = talents.find((entry) => entry.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        module: resolveModule(trait, "LT"),
        skill: resolveSkill(skill),
        suit:
            suit === undefined
                ? null
                : {
                      intervalTicks: secondsToTicks(value(suit, "interval")),
                      limit: value(suit, "max_stack_cnt"),
                      attack: value(suit, "atk"),
                      defense: value(suit, "def"),
                  },
        recovery: resolveRecovery(recovery),
    };
}

export type Parameters = ReturnType<typeof resolve>;
