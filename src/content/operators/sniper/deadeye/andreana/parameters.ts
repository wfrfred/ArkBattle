import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_218_cuttle";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, talents, trait, module, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_cuttle"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");
    const distance =
        module === null
            ? null
            : {
                  minimum: value(trait, "min_dist"),
                  maximum: value(trait, "max_dist"),
                  ratio: value(trait, "damage_scale"),
              };
    if (distance !== null && (distance.minimum < 0 || distance.maximum <= distance.minimum)) {
        throw new RangeError("invalid Deadeye module distance interval");
    }

    const base = {
        attributes,
        groupTags,
        range,
        distance,
        speed: talent === undefined ? 0 : value(talent.blackboard, "attack_speed"),
    };
    const { id, level } = skill;
    const common = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
        attack: value(level.blackboard, "atk"),
    };

    switch (id) {
        case "skcom_atk_up[3]":
            return { ...base, skill: { ...common, type: "S1" as const } };

        case "skchr_cuttle_2":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    slowScale: 1 + value(level.blackboard, "attack@move_speed"),
                    slowTicks: secondsToTicks(value(level.blackboard, "attack@duration")),
                },
            };

        default:
            throw new RangeError(`unsupported Andreana skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
