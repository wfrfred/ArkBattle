import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import type { Tables } from "../../../../../data/tables.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";

export const operatorId = "char_4139_papyrs";

function resolveSkill({ id, level }: SelectedSkill) {
    const { cost, duration, blackboard } = level;
    const common = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_papyrs_1":
            return {
                ...common,
                type: "S1" as const,
                healingScale: value(blackboard, "heal_scale"),
                shieldScale: value(blackboard, "shield_scale_skill"),
            };

        case "skchr_papyrs_2":
            return {
                ...common,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                intervalDeltaTicks: value(blackboard, "base_attack_time") * TICKS_PER_SECOND,
                attack: value(blackboard, "atk"),
                extraTargets: value(blackboard, "attack@chain.extra_value"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, trait, talents, skill, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_papyrs"]);
    const talent = talents.find((candidate) => candidate.key === "1");
    const root =
        module === null
            ? trait
            : talents.find((candidate) => candidate.key === "10_root")?.blackboard;
    if (talent === undefined || root === undefined) {
        throw new RangeError("missing chain or shield talent");
    }

    const chain = {
        maxTargets: value(root, "attack@chain.max_target"),
        jumpMultiplier: value(root, "attack@chain.atk_scale"),
        freeTarget: null,
    };
    const selected = resolveSkill(skill);
    assertPositiveSafeInteger(chain.maxTargets, "chain maximum targets");

    if (selected.type === "S2") {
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
        talent: {
            scale: value(talent.blackboard, "attack@scale"),
            durationTicks: secondsToTicks(value(talent.blackboard, "attack@shield_duration")),
        },
        skill: selected,
    };
}

export type Parameters = ReturnType<typeof resolve>;
