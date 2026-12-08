import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../../../data/blackboard.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_355_ethan";

const moduleX = "uniequip_002_ethan";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard } = level;

    switch (id) {
        case "skchr_ethan_1":
            resolveSp(level, null);

            return {
                id,
                type: "S1" as const,
                poisonDamage: value(blackboard, "attack@poison_damage"),
                poisonTicks: secondsToTicks(value(blackboard, "attack@duration")),
            };

        case "skchr_ethan_2":
            return {
                id,
                sp: resolveSp(level, "TIME"),
                cost,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                attackBonus: value(blackboard, "atk"),
                talentScale: value(blackboard, "talent_scale"),
            };

        default:
            throw new TypeError(`unknown Ethan skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX],
    );
    const talent = talents.find((entry) => entry.key === "1");
    const aura = talents.find((entry) => entry.key === "10");
    if (configuration.elite > 0 && talent === undefined) {
        throw new TypeError("missing Ethan bind talent");
    }
    if (configuration.module !== null && aura === undefined) {
        throw new TypeError("missing Ethan module talent");
    }

    return {
        attributes,
        range,
        groupTags,
        position,
        skill: resolveSkill(skill),
        dodgeChance: value(trait, "prob"),
        talent:
            talent === undefined
                ? null
                : {
                      chance: value(talent.blackboard, "prob"),
                      bindTicks: secondsToTicks(value(talent.blackboard, "frozen_duration")),
                  },
        slowScale: aura === undefined ? null : 1 + value(aura.blackboard, "move_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
