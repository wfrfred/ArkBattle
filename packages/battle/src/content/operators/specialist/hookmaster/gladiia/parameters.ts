import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import type { Module } from "../traction.js";

export const operatorId = "char_474_glady";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, blackboard, range, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_glady_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(blackboard, "atk_scale"),
                force: value(blackboard, "force"),
            };

        case "skchr_glady_2":
            if (!range) {
                throw new TypeError("missing Gladiia S2 range");
            }

            return {
                ...base,
                type: "S2" as const,
                range,
                durationTicks: secondsToTicks(duration),
                interval: value(blackboard, "base_attack_time"),
                targets: value(blackboard, "attack@max_target"),
                scale: value(blackboard, "attack@atk_scale"),
                force: value(blackboard, "attack@force"),
            };

        case "skchr_glady_3":
            return {
                ...base,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                scale: value(blackboard, "atk_scale"),
                force: value(blackboard, "force"),
                netForce: value(blackboard, "attack@force"),
                vortexTicks: secondsToTicks(value(blackboard, "hit_duration")),
                intervalTicks: secondsToTicks(value(blackboard, "interval")),
                slow: value(blackboard, "move_speed"),
            };

        default:
            throw new TypeError(`unknown Gladiia skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_glady", "uniequip_003_glady"],
    );
    const waves = talents.find((t) => t.key === "1")?.blackboard;
    const prey = talents.find((t) => t.key === "2")?.blackboard;
    const boost = talents.find((t) => t.key === "10_root")?.blackboard;
    const equipment = configuration.module;
    let module: Module = null;
    if (equipment?.id === "uniequip_002_glady") {
        module = { type: "X", powerPerTile: value(trait, "value") / value(trait, "dist") };
    } else if (boost) {
        module = {
            type: "Y",
            radius: value(boost, "attack@range_radius"),
            delta: value(boost, "attack@delta_force"),
        };
    }

    return {
        attributes,
        groupTags,
        range,
        position: "ALL" as const,
        skill: resolveSkill(skill),
        module,
        waves: waves
            ? {
                  recovery: value(waves, "hp_recovery_per_sec_by_max_hp_ratio"),
                  reduction: value(waves, "damage_resistance"),
                  allEnemies: equipment?.id === "uniequip_002_glady" && equipment.level >= 2,
              }
            : null,
        prey: prey ? { weight: value(prey, "value"), scale: value(prey, "atk_scale") } : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S1 = Extract<Parameters["skill"], { type: "S1" }>;

export type S2 = Extract<Parameters["skill"], { type: "S2" }>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
