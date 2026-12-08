import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { Talent } from "../../../common/parameters/talent.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_333_sidero";

function resolveSkill({ id, level }: SelectedSkill) {
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };

    switch (id) {
        case "skcom_heal_self[3]":
            return { ...base, type: "S1" as const, heal: value(level.blackboard, "heal_scale") };

        case "skchr_sidero_2":
            if (level.range === null) {
                throw new TypeError("Sideroca S2 requires a range");
            }

            return {
                ...base,
                type: "S2" as const,
                durationTicks: secondsToTicks(level.duration),
                range: level.range,
                attack: value(level.blackboard, "atk"),
                recovery: value(level.blackboard, "hp_recovery_per_sec_by_max_hp_ratio"),
            };

        default:
            throw new TypeError(`unsupported Sideroca skill ${id}`);
    }
}

function resolveTalent(talent: Talent) {
    const kills = value(talent.blackboard, "times");
    assertPositiveSafeInteger(kills, "Sideroca talent kill count");

    return {
        kills,
        speed: value(talent.blackboard, "attack_speed"),
        resistance: -value(talent.blackboard, "one_minus_status_resistance"),
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, talents, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_sidero"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        range,
        skill: resolveSkill(skill),
        talent: talent === undefined ? null : resolveTalent(talent),
        fragile: module === null ? 0 : value(trait, "damage_scale") - 1,
    };
}

export type Parameters = ReturnType<typeof resolve>;
