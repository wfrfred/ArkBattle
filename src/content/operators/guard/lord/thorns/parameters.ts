import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_293_thorns";

const moduleX = "uniequip_002_thorns";
const moduleDelta = "uniequip_003_thorns";

function resolveSkill({ id, level }: SelectedSkill) {
    const { range, blackboard } = level;
    const base = {
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
        attack: value(blackboard, "atk"),
    };
    if (id === "skcom_atk_up[3]") {
        return { ...base, id, type: "S1", sp: resolveSp(level, "TIME") } as const;
    }
    if (range === null) {
        throw new TypeError("Thorns skill requires a range");
    }
    switch (id) {
        case "skchr_thorns_2":
            return {
                ...base,
                id,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                range,
                defense: value(blackboard, "def"),
                cooldownTicks: secondsToTicks(value(blackboard, "cooldown")),
                count: value(blackboard, "max_target"),
            };

        case "skchr_thorns_3":
            if (value(blackboard, "thorns_s_3[b].duration") !== -1) {
                throw new TypeError("Thorns second phase must be unlimited");
            }

            return {
                ...base,
                id,
                type: "S3" as const,
                sp: resolveSp(level, "ACTION"),
                range,
                speed: value(blackboard, "attack_speed"),
                permanentAttack: value(blackboard, "thorns_s_3[b].atk"),
                permanentSpeed: value(blackboard, "thorns_s_3[b].attack_speed"),
            };

        default:
            throw new TypeError(`unsupported Thorns skill ${id}`);
    }
}

function resolvePoison(bb: Blackboard, equipment: Configuration["module"]) {
    const base = {
        durationTicks: secondsToTicks(value(bb, "duration")),
        normal: value(bb, "damage[normal]"),
        ranged: value(bb, "damage[ranged]"),
    };
    if (equipment !== null && equipment.level >= 2) {
        return equipment.id === moduleX
            ? { ...base, type: "STACKING" as const, limit: value(bb, "max_cnt") }
            : { ...base, type: "NEURAL" as const, burstScale: value(bb, "ep_break_multi") };
    }

    return { ...base, type: "BASIC" as const };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleDelta],
    );
    const poison = talents.find((entry) => entry.key === "1");
    const recovery = talents.find((entry) => entry.key === "2")?.blackboard;
    const injury = talents.find((entry) => entry.key === "10");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        rangedScale: value(trait, "atk_scale"),
        artsScale: configuration.module?.id === moduleX ? value(trait, "atk_scale_m") : 0,
        neuralRatio: injury === undefined ? null : value(injury.blackboard, "ep_damage_ratio"),
        poison:
            poison === undefined ? null : resolvePoison(poison.blackboard, configuration.module),
        recovery:
            recovery === undefined
                ? null
                : {
                      delayTicks: secondsToTicks(value(recovery, "delay")),
                      ratio: value(recovery, "hp_recovery_per_sec_by_max_hp_ratio"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
