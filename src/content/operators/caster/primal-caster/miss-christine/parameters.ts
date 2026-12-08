import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4198_christ";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost, duration } = level;
    const base = { id, sp: resolveSp(level, "TIME"), cost };

    switch (id) {
        case "skchr_christ_1":
            return {
                ...base,
                type: "S1" as const,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                maxTargets: value(blackboard, "attack@max_target"),
                epRatio: value(blackboard, "attack@ep_damage_ratio"),
            };

        case "skchr_christ_2":
            return {
                ...base,
                type: "S2" as const,
                lingerTicks: secondsToTicks(value(blackboard, "projectile_delay_time")),
                intervalTicks: secondsToTicks(value(blackboard, "interval")),
                radius: value(blackboard, "projectile_range"),
                scale: value(blackboard, "atk_scale"),
                neuralScale: value(blackboard, "atk_scale_ep"),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, trait, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_christ"],
    );
    const talent = talents.find((candidate) => candidate.key === "1");
    const palsyingBonus = talents.find((candidate) => candidate.key === "10");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        talent: talent === undefined ? null : value(talent.blackboard, "atk_scale"),
        palsyingBonus:
            palsyingBonus === undefined ? 1 : value(palsyingBonus.blackboard, "atk_scale"),
        burstScale: configuration.module === null ? 1 : value(trait, "damage_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
