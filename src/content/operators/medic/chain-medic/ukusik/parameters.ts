import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4224_turdus";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard } = level;
    const common = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_turdus_1":
            return {
                ...common,
                type: "S1" as const,
                durationTicks: secondsToTicks(duration),
                speed: value(blackboard, "attack_speed"),
                extraTargets: value(blackboard, "attack@chain.extra_value"),
            };

        case "skchr_turdus_2":
            return {
                ...common,
                type: "S2" as const,
                hpLossRatio: value(blackboard, "turdus_s2[self_damage].hp_ratio"),
                durationTicks: secondsToTicks(value(blackboard, "bonus_duration")),
                pulseScale: value(blackboard, "turdus_s2[continues_heal].heal_scale"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, trait, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_turdus"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");

    const chain = {
        maxTargets: value(trait, "attack@chain.max_target"),
        jumpMultiplier: value(trait, "attack@chain.atk_scale"),
    };
    assertPositiveSafeInteger(chain.maxTargets, "chain maximum targets");

    const selected = resolveSkill(skill);
    if (selected.type === "S1") {
        assertPositiveSafeInteger(
            chain.maxTargets + selected.extraTargets,
            "skill maximum targets",
        );
    }

    return {
        attributes,
        groupTags,
        position,
        range,
        chain,
        talent: talent === undefined ? null : value(talent.blackboard, "attack@chain.atk_scale_2"),
        skill: selected,
    };
}

export type Parameters = ReturnType<typeof resolve>;
