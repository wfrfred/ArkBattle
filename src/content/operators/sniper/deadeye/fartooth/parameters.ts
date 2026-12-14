import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_430_fartth";

const x = "uniequip_002_fartth";
const y = "uniequip_003_fartth";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [x, y],
    );
    const selection = configuration.module;
    const focus = talents.find((candidate) => candidate.key === "1");
    const breath = talents.find((candidate) => candidate.key === "2");
    const distance =
        selection?.id === x
            ? {
                  minimum: value(trait, "min_dist"),
                  maximum: value(trait, "max_dist"),
                  ratio: value(trait, "damage_scale"),
              }
            : null;
    if (distance !== null && (distance.minimum < 0 || distance.maximum <= distance.minimum)) {
        throw new RangeError("invalid Deadeye module distance interval");
    }

    const base = {
        attributes,
        groupTags,
        position,
        range,
        distance,
        survivalSp: selection?.id === y ? value(trait, "sp") : null,
        focus:
            focus === undefined
                ? null
                : {
                      attack: value(focus.blackboard, "atk"),
                      delayTicks: secondsToTicks(value(focus.blackboard, "delay")),
                      speed:
                          selection?.id === y && selection.level >= 2
                              ? value(focus.blackboard, "attack_speed")
                              : 0,
                  },
        breath: breath === undefined ? null : { taunt: value(breath.blackboard, "taunt_level") },
    };
    const { id, level } = skill;
    const common = {
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };

    switch (id) {
        case "skcom_quickattack[3]":
            return {
                ...base,
                skill: {
                    ...common,
                    id,
                    type: "S1" as const,
                    attack: value(level.blackboard, "atk"),
                    speed: value(level.blackboard, "attack_speed"),
                },
            };

        case "skchr_fartth_2":
            return {
                ...base,
                skill: {
                    ...common,
                    id,
                    type: "S2" as const,
                    speed: value(level.blackboard, "attack_speed"),
                },
            };

        case "skchr_fartth_3":
            return {
                ...base,
                skill: {
                    ...common,
                    id,
                    type: "S3" as const,
                    attack: value(level.blackboard, "atk"),
                    outsideScale: value(level.blackboard, "damage_scale"),
                },
            };

        default:
            throw new RangeError(`unsupported Fartooth skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
