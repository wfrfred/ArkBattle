import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { Talent } from "../../../common/parameters/talent.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_274_astesi";

function resolveSkill({ id, level }: SelectedSkill) {
    const base = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
        attack: value(level.blackboard, "atk"),
        defense: value(level.blackboard, "def"),
    };

    switch (id) {
        case "skchr_astesi_1":
            return { ...base, type: "S1" as const };

        case "skchr_astesi_2":
            return { ...base, type: "S2" as const, block: value(level.blackboard, "block_cnt") };

        default:
            throw new TypeError(`unsupported Astesia skill ${id}`);
    }
}

function resolveTalent(talent: Talent, defenseEnabled: boolean) {
    const interval = secondsToTicks(value(talent.blackboard, "interval"));
    const maxStacks = value(talent.blackboard, "max_stack_cnt");
    assertPositiveSafeInteger(interval, "Astesia talent interval");
    assertPositiveSafeInteger(maxStacks, "Astesia talent maximum stack count");

    return {
        interval,
        maxStacks,
        speed: value(talent.blackboard, "attack_speed"),
        defense: defenseEnabled ? value(talent.blackboard, "def") : 0,
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, talents, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_astesi"],
    );
    const talent = talents.find((entry) => entry.key === "1");

    return {
        attributes,
        groupTags,
        range,
        skill: resolveSkill(skill),
        talent:
            talent === undefined
                ? null
                : resolveTalent(talent, module !== null && module.level >= 2),
        fragile: module === null ? 0 : value(trait, "damage_scale") - 1,
    };
}

export type Parameters = ReturnType<typeof resolve>;
