import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveFirstAid } from "../first-aid.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_2025_shu";

function resolveSkill(skill: SelectedSkill) {
    const { id, level } = skill;
    if (id === "skchr_shu_1") {
        return resolveFirstAid(skill);
    }

    const { range, blackboard, cost } = level;
    if (range === null) {
        throw new TypeError("Shu requires a healing range");
    }

    const base = {
        id,
        range,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(level.duration),
        attack: value(blackboard, "atk"),
    };

    switch (id) {
        case "skchr_shu_2":
            return {
                ...base,
                type: "S2" as const,
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                block: value(blackboard, "block_cnt"),
                targets: value(blackboard, "attack@max_target"),
                farmScale: value(blackboard, "extra_extend_scale"),
            };

        case "skchr_shu_3":
            return {
                ...base,
                type: "S3" as const,
                allyAttack: value(blackboard, "e_atk"),
                speed: value(blackboard, "e_attack_speed"),
                distance: value(blackboard, "max_distance"),
            };

        default:
            throw new TypeError(`unsupported Shu skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_shu", "uniequip_003_shu"],
    );
    const farm = talents.find((entry) => entry.key === "1")?.blackboard;
    const born = farm?.find((entry) => entry.key === "born_range_id");
    const seasons = talents.find((entry) => entry.key === "2")?.blackboard;
    const extra = talents.find((entry) => entry.key === "20_root")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        module: resolveModule(trait, "LE"),
        skill: resolveSkill(skill),
        farm:
            farm === undefined
                ? null
                : {
                      recovery: value(farm, "hp_recovery_per_sec"),
                      shelter: value(farm, "damage_resistance"),
                      cross: parseRange(tables.ranges, "x-5"),
                      born: born === undefined ? [] : parseRange(tables.ranges, born.valueStr),
                  },
        seasons:
            seasons === undefined
                ? null
                : {
                      maxHp: value(seasons, "max_hp"),
                      speed: value(seasons, "attack_speed"),
                      attack: value(seasons, "atk"),
                      intervalTicks: secondsToTicks(value(seasons, "interval")),
                      sp: value(seasons, "sp"),
                      extra: extra === undefined ? null : value(extra, "atk"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
