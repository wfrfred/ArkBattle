import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_4009_irene";

function resolveSkill({ id, level }: SelectedSkill) {
    const read = (key: string) => value(level.blackboard, key);
    const base = {
        id,
        sp: resolveSp(level, "ACTION"),
        cost: level.cost,
        scale: read("atk_scale"),
        levitateTicks: secondsToTicks(read("levitate")),
    };
    if (id === "skchr_irene_1") {
        return { ...base, type: "S1" as const };
    }
    if (level.range === null) {
        throw new TypeError("Irene cast requires a range");
    }

    const range = level.range;

    switch (id) {
        case "skchr_irene_2":
            return {
                ...base,
                type: "S2" as const,
                range,
                count: read("max_target"),
                maxWeight: read("value"),
            };

        case "skchr_irene_3":
            return {
                ...base,
                type: "S3" as const,
                range,
                shotScale: read("multi_atk_scale"),
                shots: read("multi_times"),
                interval: read("multi_hit_interval"),
            };

        default:
            throw new TypeError(`unsupported Irene skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, groupTags, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_irene", "uniequip_003_irene", "uniequip_004_irene"],
    );
    const fire = talents.find((t) => t.key === "1")?.blackboard;
    const sword = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        position,
        groupTags,
        range,
        skill: resolveSkill(skill),
        module: resolveModule(trait),
        fire:
            fire === undefined
                ? null
                : { chance: value(fire, "prob"), penetration: value(fire, "def_penetrate") },
        refund: fire?.find((entry) => entry.key === "sp")?.value ?? null,
        sword:
            sword === undefined
                ? null
                : { attack: value(sword, "atk"), speed: value(sword, "attack_speed") },
    };
}

export type Parameters = ReturnType<typeof resolve>;
