import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_1016_agoat2";

const moduleY = "uniequip_003_agoat2";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, trait, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_agoat2", moduleY],
    );
    const mist = talents.find((t) => t.key === "1")?.blackboard;
    const ash = talents.find((t) => t.key === "2")?.blackboard;
    const base = {
        attributes,
        groupTags,
        position,
        range,
        ratio: value(trait, "ep_heal_ratio"),
        injurySpeed: configuration.module?.id === moduleY ? value(trait, "attack_speed") : null,
        mist:
            mist === undefined
                ? null
                : {
                      scale: value(mist, "heal_scale"),
                      durationTicks: secondsToTicks(value(mist, "duration")),
                      maxStacks: value(mist, "max_stack_cnt"),
                  },
        ash:
            ash === undefined
                ? null
                : { maxHp: value(ash, "max_hp"), resistance: value(ash, "ep_damage_resistance") },
    };
    const { id, level } = skill;
    const common = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const board = level.blackboard;

    switch (id) {
        case "skchr_agoat2_1":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S1" as const,
                    attack: value(board, "atk"),
                    epRatio: value(board, "agoat2_s_1[aura].ep_heal_ratio"),
                },
            };

        case "skchr_agoat2_2":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S2" as const,
                    shieldScale: value(board, "agoat2_s_2[shield].atk_scale"),
                    durationTicks: secondsToTicks(value(board, "duration")),
                },
            };

        case "skchr_agoat2_3":
            return {
                ...base,
                skill: {
                    ...common,
                    type: "S3" as const,
                    healScale: value(board, "attack@heal_scale"),
                    talentScale: value(board, "talent_scale"),
                    durationTicks: secondsToTicks(level.duration),
                },
            };

        default:
            throw new RangeError(`unsupported Eyjafjalla the Hvit Aska skill ${id}`);
    }
}

export type Parameters = ReturnType<typeof resolve>;
