import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { denseArray, record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectRange } from "../../../common/parameters/range.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import {
    parseSkillLevel,
    resolveSp,
    type SelectedSkill,
} from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { resolveAftershocks } from "../aftershock.js";

export const operatorId = "char_391_rosmon";

export const tokenId = "token_10012_rosmon_shield";

function equipment({ elite, level, skillLevel }: Configuration & SkillSelection, tables: Tables) {
    const token = record(tables.characters[tokenId], "tactical equipment");
    const stats = { elite, level, potential: 1 } as const;
    const talent = resolveTalents(token, stats, null, "TOKEN").find((t) => t.key === "1");
    if (!talent) {
        throw new RangeError("missing tactical equipment talent");
    }

    const skillId = "sktok_rosmon";
    const levels = denseArray(
        record(tables.skills[skillId], "equipment skill").levels,
        "skill levels",
    );
    const skill = parseSkillLevel(
        record(levels[skillLevel - 1], "equipment skill level"),
        tables.ranges,
    );

    return {
        position: parsePlacement(token.position),
        groupTags: parseGroupTags(token),
        attributes: resolveAttributes(token, stats, selectTrust(tables.favor, 0), null),
        range: selectRange(token, tables.ranges, elite),
        defense: value(talent.blackboard, "def"),
        skillId,
        stunTicks: secondsToTicks(value(skill.blackboard, "stun")),
    };
}

function resolveSkill(
    { id, level }: SelectedSkill,
    configuration: Configuration & SkillSelection,
    tables: Tables,
) {
    const { cost, blackboard, duration } = level;
    if (id === "skchr_rosmon_1") {
        return {
            type: "S1" as const,
            id,
            cost,
            sp: resolveSp(level, "ACTION"),
            arts: value(blackboard, "extra_atk_scale"),
        };
    }

    const base = {
        id,
        cost,
        sp: resolveSp(level, "TIME"),
        durationTicks: secondsToTicks(duration),
        attack: value(blackboard, "atk"),
        interval: value(blackboard, "base_attack_time"),
    };

    switch (id) {
        case "skchr_rosmon_2":
            return {
                ...base,
                type: "S2" as const,
                extra: value(blackboard, "add_times"),
                chance: value(blackboard, "attack@prob"),
                stunTicks: secondsToTicks(value(blackboard, "attack@stun")),
            };

        case "skchr_rosmon_3":
            return {
                ...base,
                type: "S3" as const,
                targets: value(blackboard, "attack@max_target"),
                equipment: equipment(configuration, tables),
            };

        default:
            throw new RangeError(`unsupported Rosmontis skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, range, groupTags, trait, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_rosmon", "uniequip_003_rosmon"],
    );
    const first = talents.find((t) => t.key === "1");
    const second = talents.find((t) => t.key === "2");

    return {
        attributes,
        position,
        range,
        groupTags,
        aftershocks: resolveAftershocks(trait),
        penetration: first ? value(first.blackboard, "def_penetrate_fixed") : 0,
        stability: second ? value(second.blackboard, "atk") : 0,
        skill: resolveSkill(skill, configuration, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Equipment = Extract<Parameters["skill"], { type: "S3" }>["equipment"];
