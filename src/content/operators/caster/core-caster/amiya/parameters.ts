import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_002_amiya";

const moduleY = "uniequip_002_amiya";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard, range } = level;
    const base = {
        sp: resolveSp(level, "TIME"),
        cost,
        durationTicks: secondsToTicks(duration),
    };

    switch (id) {
        case "skcom_magic_rage[3]":
            return { ...base, id, type: "S1" as const, speed: value(blackboard, "attack_speed") };

        case "skchr_amiya_2":
            return {
                ...base,
                id,
                type: "S2" as const,
                beginTicks: 5,
                scale: value(blackboard, "attack@atk_scale"),
                shots: value(blackboard, "attack@times"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        case "skchr_amiya_3":
            if (range === null) {
                throw new TypeError("Chimera requires its own attack range");
            }

            return {
                ...base,
                id,
                type: "S3" as const,
                beginTicks: 4,
                attack: value(blackboard, "atk"),
                maxHp: value(blackboard, "max_hp"),
                range,
            };

        default:
            throw new TypeError(`unsupported Amiya skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleY],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        eliteHitSp: configuration.module === null ? 0 : value(trait, "sp"),
        absorption:
            talent === undefined
                ? null
                : {
                      hit: value(talent.blackboard, "amiya_t_1[atk].sp"),
                      kill: value(talent.blackboard, "amiya_t_1[kill].sp"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
