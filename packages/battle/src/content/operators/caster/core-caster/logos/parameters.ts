import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4133_logos";

const delta = "uniequip_002_logos";
const moduleY = "uniequip_003_logos";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, range, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };
    if (id === "skchr_logos_2") {
        return {
            ...base,
            type: "S2" as const,
            durationTicks: secondsToTicks(duration),
            resistance: value(blackboard, "magic_resistance"),
            period: secondsToTicks(value(blackboard, "attack@cooldown")),
            baseScale: value(blackboard, "attack@atk_scale_base"),
            scalePerStack: value(blackboard, "attack@atk_scale_delta"),
            speedPerStack: value(blackboard, "attack@move_speed"),
            maxStacks: value(blackboard, "attack@max_stack_cnt"),
        };
    }

    if (range === null) {
        throw new TypeError(`missing attack range for ${id}`);
    }

    const expanded = { ...base, range, attackBonus: value(blackboard, "atk") };

    switch (id) {
        case "skchr_logos_1":
            return {
                ...expanded,
                type: "S1" as const,
                threshold: value(blackboard, "attack@kill_atk_scale"),
                killDamage: value(blackboard, "attack@kill_damage"),
            };

        case "skchr_logos_3":
            return {
                ...expanded,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                maxTargets: value(blackboard, "attack@max_target"),
                projectileScale: value(blackboard, "projectile_move_scale"),
            };

        default:
            throw new TypeError(`unsupported Logos skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [delta, moduleY],
    );
    const { module } = configuration;
    const enhancedDelta = module?.id === delta && module.level >= 2;
    const enhancedY = module?.id === moduleY && module.level >= 2;
    const evolution = talents.find(
        ({ key }) => key === (enhancedDelta ? "11_root" : "1"),
    )?.blackboard;
    const incision = talents.find(({ key }) => key === "2")?.blackboard;
    const injury = talents.find(({ key }) => key === "10")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        eliteHitSp: module?.id === moduleY ? value(trait, "sp") : 0,
        necrosisRatio: injury === undefined ? 0 : value(injury, "ep_damage_ratio"),
        evolution:
            evolution === undefined
                ? null
                : {
                      probability: value(evolution, "prob"),
                      scale: value(evolution, "atk_scale"),
                      sluggishTicks: secondsToTicks(value(evolution, "sluggish")),
                      count: enhancedY ? value(evolution, "emit_count") : 1,
                      elementalScale: enhancedDelta ? value(evolution, "element_atk_scale") : 0,
                  },
        incision:
            incision === undefined
                ? null
                : {
                      durationTicks: secondsToTicks(value(incision, "duration")),
                      resistance: value(incision, "magic_resistance"),
                      addition: value(incision, "atk_addition"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
