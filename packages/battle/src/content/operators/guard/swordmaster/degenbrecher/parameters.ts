import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_4116_blkkgt";

function resolveSkill({ id, level }: SelectedSkill) {
    const read = (key: string) => value(level.blackboard, key);
    if (level.range === null) {
        throw new TypeError("Degenbrecher skill requires a range");
    }

    const base = { id, cost: level.cost, range: level.range, count: read("max_target") };

    switch (id) {
        case "skchr_blkkgt_1":
            return {
                ...base,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                scale: read("atk_scale_s1"),
            };

        case "skchr_blkkgt_2":
            return {
                ...base,
                type: "S2" as const,
                sp: resolveSp(level, "ACTION"),
                chance: read("prob"),
                scale: read("dot_scale"),
                blocked: read("blkkgt_s_2[blocked].trig_cnt"),
                free: read("blkkgt_s_2[not_blocked].trig_cnt"),
            };

        case "skchr_blkkgt_3":
            return {
                ...base,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                chance: read("prob"),
                scale: read("d_atk_scale"),
                interval: read("d_hit_interval"),
                pullInterval: read("p_hit_interval"),
                force: read("p_force"),
                endScale: read("e_atk_scale_end"),
                endForce: read("e_force"),
            };

        default:
            throw new TypeError(`unsupported Degenbrecher skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_blkkgt", "uniequip_003_blkkgt"],
    );
    const martial = talents.find((t) => t.key === "1")?.blackboard;
    const legend = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        position,
        groupTags,
        range,
        skill: resolveSkill(skill),
        module: resolveModule(trait),
        martial:
            martial === undefined
                ? null
                : {
                      chance: value(martial, "prob"),
                      scale: value(martial, "atk_scale"),
                      ticks: secondsToTicks(value(martial, "not_combat")),
                  },
        penetration: legend === undefined ? 0 : value(legend, "def_penetrate"),
        contract: legend?.some((entry) => entry.key === "not_combat")
            ? { attack: value(legend, "atk"), ticks: secondsToTicks(value(legend, "not_combat")) }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;
