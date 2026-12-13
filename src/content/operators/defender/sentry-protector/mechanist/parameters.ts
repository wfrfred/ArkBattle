import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { value, type Blackboard } from "../../../../../data/blackboard.js";
import { denseArray, record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectRange } from "../../../common/parameters/range.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents, type Talent } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_4230_mcnist";

export const tokenId = "token_10069_mcnist_mcgraf";

function lifeEquation(talents: readonly Talent[]) {
    const talent = talents.find((entry) => entry.key === "2");

    return talent === undefined ? null : value(talent.blackboard, "hp_ratio");
}

function resolveToken(configuration: Configuration, tables: Tables) {
    const token = record(tables.characters[tokenId], "structural principle");
    const talents = resolveTalents(token, configuration, null, "TOKEN");
    const duration = talents.find((entry) => entry.key === "1");
    if (!duration) {
        throw new TypeError("missing Structural Principle duration");
    }

    const { elite, level } = configuration;

    return {
        position: parsePlacement(token.position),
        groupTags: parseGroupTags(token),
        attributes: resolveAttributes(
            token,
            { elite, level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        range: selectRange(token, tables.ranges, elite),
        shield: lifeEquation(talents),
        durationTicks: secondsToTicks(value(duration.blackboard, "skill@duration")),
    };
}

function count(blackboard: Blackboard, key: string) {
    const amount = value(blackboard, key);
    assertPositiveSafeInteger(amount, key);

    return amount;
}

function resolveSkill({ id, level }: SelectedSkill, configuration: Configuration, tables: Tables) {
    const { blackboard, cost } = level;

    switch (id) {
        case "skchr_mcnist_1":
            return {
                id,
                cost,
                type: "S1" as const,
                sp: resolveSp(level, "ACTION"),
                ammo: count(blackboard, "attack@trigger_time"),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                scale: value(blackboard, "attack@atk_scale"),
                pulses: count(blackboard, "attack@times"),
                pulseTicks: secondsToTicks(value(blackboard, "attack@interval")),
                lingerTicks: secondsToTicks(value(blackboard, "attack@projectile_delay_time")),
                radius: value(blackboard, "attack@projectile_range"),
            };

        case "skchr_mcnist_2":
            return {
                id,
                cost,
                type: "S2" as const,
                sp: resolveSp(level, "TIME"),
                ammo: count(blackboard, "trigger_time"),
                attack: value(blackboard, "atk"),
                shield: value(blackboard, "hp_ratio"),
                scale: value(blackboard, "atk_scale"),
                radius: value(blackboard, "range_radius"),
                trembleTicks: secondsToTicks(value(blackboard, "not_combat")),
            };

        case "skchr_mcnist_3": {
            const token = record(tables.characters[tokenId], "structural principle");
            const aura = resolveTalents(token, configuration, null, "TOKEN").find(
                (entry) => entry.key === "-1",
            );
            if (!aura) {
                throw new TypeError("missing Structural Principle weaken talent");
            }

            const rush = record(tables.skills.sktok_mcgraf_3, "rush skill");
            const range = record(denseArray(rush.levels, "rush levels")[0], "rush level").rangeId;

            return {
                id,
                cost,
                type: "S3" as const,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(level.duration),
                attack: value(blackboard, "atk"),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                scale: value(blackboard, "attack@atk_scale"),
                cross: parseRange(
                    tables.ranges,
                    blackboard.find((entry) => entry.key === "attack@projectile_range")?.valueStr,
                ),
                rush: parseRange(tables.ranges, range),
                rushScale: value(blackboard, "atk_scale"),
                radius: value(blackboard, "projectile_range"),
                weaken: {
                    ratio: -value(aura.blackboard, "atk"),
                    radius: value(aura.blackboard, "range_radius"),
                    step: value(aura.blackboard, "atk_interval"),
                    intervalTicks: secondsToTicks(value(aura.blackboard, "interval")),
                },
            };
        }

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, position, groupTags, talents, skill } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_mcnist"],
    );

    return {
        attributes,
        range,
        position,
        groupTags,
        shield: lifeEquation(talents),
        token: talents.some((entry) => entry.key === "1")
            ? resolveToken(configuration, tables)
            : null,
        skill: resolveSkill(skill, configuration, tables),
    };
}

export type Parameters = ReturnType<typeof resolve>;
