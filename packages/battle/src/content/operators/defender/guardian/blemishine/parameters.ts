import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_423_blemsh";

function resolveSkill({ id, level }: SelectedSkill) {
    const { range, blackboard, cost, duration } = level;
    if (range === null) {
        throw new TypeError("Blemishine requires a healing range");
    }

    const base = { id, cost, range };

    switch (id) {
        case "skchr_blemsh_1":
            return {
                ...base,
                type: "S1" as const,
                sp: resolveSp(level, "TIME"),
                attackScale: value(blackboard, "atk_scale"),
                healScale: value(blackboard, "heal_scale"),
            };

        case "skchr_blemsh_2":
            return {
                ...base,
                type: "S2" as const,
                sp: resolveSp(level, "HIT"),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                recovery: value(blackboard, "attack@atk_to_hp_recovery_ratio"),
            };

        case "skchr_blemsh_3":
            return {
                ...base,
                type: "S3" as const,
                sp: resolveSp(level, "HIT"),
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                defense: value(blackboard, "def"),
                artsScale: value(blackboard, "attack@blemsh_s_3_extra_dmg[magic].atk_scale"),
                healScale: value(blackboard, "heal_scale"),
            };

        default:
            throw new TypeError(`unsupported Blemishine skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_blemsh", "uniequip_003_blemsh"],
    );
    const knight = talents.find((entry) => entry.key === "1")?.blackboard;
    const mercy = talents.find((entry) => entry.key === "2")?.blackboard;
    const opening = talents.find((entry) => entry.key === "20_root")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        module: resolveModule(trait, "LT"),
        knight: knight === undefined ? null : value(knight, "sp"),
        deploymentSp: knight?.some((entry) => entry.key === "blemsh_e_sp.sp")
            ? value(knight, "blemsh_e_sp.sp")
            : null,
        mercy: mercy === undefined ? null : value(mercy, "atk_scale"),
        sleepTicks: opening === undefined ? null : secondsToTicks(value(opening, "sleep_duration")),
    };
}

export type Parameters = ReturnType<typeof resolve>;
