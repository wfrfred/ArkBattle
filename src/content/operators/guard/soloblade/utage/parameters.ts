import { secondsToTicks } from "../../../../../core/tick.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectTalents } from "../../../common/parameters/talent.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { value } from "../../../common/parameters/blackboard.js";
import { resolveSp } from "../../../common/parameters/skill.js";

export const operatorId = "char_337_utage";

const moduleX = "uniequip_002_utage";

function resolveSkill({ id, level }: ReturnType<typeof resolveStandard>["skill"]) {
    const { cost, duration, blackboard } = level;

    switch (id) {
        case "skchr_utage_1":
            return {
                id,
                sp: resolveSp(level, "TIME"),
                cost,
                type: "S1" as const,
                durationTicks: secondsToTicks(duration),
                defenseBonus: value(blackboard, "def"),
                recoveryRatio: value(blackboard, "hp_recovery_per_sec_by_max_hp_ratio"),
            };

        case "skchr_utage_2":
            if (value(blackboard, "respawn_time") !== 1) {
                throw new RangeError("unsupported Utage redeploy multiplier");
            }

            resolveSp(level, null);

            return {
                id,
                type: "S2" as const,
                durationTicks: secondsToTicks(value(blackboard, "duration")),
                attackBonus: value(blackboard, "atk"),
                hpLossRatio: value(blackboard, "hp_ratio"),
            };

        default:
            throw new TypeError(`unknown Utage skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX],
    );
    // This module's hidden trait talent uses talentIndex=0 but does not replace the original prefab talent.
    const character = record(tables.characters[operatorId], "Utage character record");
    const talent = selectTalents(character, configuration, null).find((entry) => entry.key === "1");
    if (talent === undefined) {
        throw new TypeError("missing Utage berserk talent");
    }

    const protection = talents.find((entry) => entry.key === "10");
    const coldBlood = talents.find((entry) => entry.key === "11");
    if (
        configuration.module !== null &&
        (protection === undefined || (configuration.module.level >= 2 && coldBlood === undefined))
    ) {
        throw new TypeError("missing Utage module talent");
    }

    return {
        attributes,
        groupTags,
        range,
        skill: resolveSkill(skill),
        heal: value(trait, "value"),
        berserk: {
            maxBonus: value(talent.blackboard, "min_attack_speed"),
            minHpRatio: value(talent.blackboard, "min_hp_ratio"),
        },
        shelter:
            protection === undefined
                ? null
                : {
                      threshold: value(protection.blackboard, "hp_ratio"),
                      ratio: value(protection.blackboard, "damage_resistance"),
                  },
        coldBlood:
            coldBlood === undefined
                ? null
                : {
                      threshold: value(coldBlood.blackboard, "hp_ratio"),
                      attack: value(coldBlood.blackboard, "atk"),
                      defense: value(coldBlood.blackboard, "def"),
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
