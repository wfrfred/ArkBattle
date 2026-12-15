import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectRange } from "../../../common/parameters/range.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_1042_phatm2";

function summon(id: string, { elite, level }: Configuration, tables: Tables) {
    const token = record(tables.characters[id], id);

    return {
        id,
        attributes: resolveAttributes(
            token,
            { elite, level, potential: 1 },
            selectTrust(tables.favor, 100),
            null,
        ),
        position: parsePlacement(token.position),
        range: selectRange(token, tables.ranges, elite),
        groupTags: parseGroupTags(token),
    };
}

function resolveSkill({ id, level }: SelectedSkill, configuration: Configuration, tables: Tables) {
    const { blackboard, cost, range, duration } = level;

    switch (id) {
        case "skchr_phatm2_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
                amplification: value(blackboard, "ep_damage_scale"),
                bindTicks: secondsToTicks(value(blackboard, "unmove")),
            };

        case "skchr_phatm2_2":
            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                speed: value(blackboard, "attack_speed"),
                radius: value(blackboard, "talent@range_radius"),
                token: summon("token_10054_phatm2_encdool", configuration, tables),
                scale: value(blackboard, "atk_scale"),
                ratio: value(blackboard, "ep_damage_ratio_token"),
                maxTargets: value(blackboard, "max_target"),
                durationTicks: secondsToTicks(value(blackboard, "buff_time")),
                slowTicks: secondsToTicks(value(blackboard, "sluggish")),
                intervalTicks: secondsToTicks(value(blackboard, "interval_damage")),
            };

        case "skchr_phatm2_3":
            if (range === null) {
                throw new RangeError("missing Tragodia S3 range");
            }

            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                range,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                ratio: value(blackboard, "ep_damage_ratio"),
                intervalTicks: secondsToTicks(value(blackboard, "interval")),
                recovery: value(blackboard, "talent@ep_break_recover_speed"),
                lingerTicks: secondsToTicks(
                    value(blackboard, "phatm2_s_3[token_cooldown].interval"),
                ),
                token: summon("token_10055_phatm2_mndclv", configuration, tables),
            };

        default:
            throw new RangeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, talents, skill, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_phatm2"],
    );
    const first = talents.find((t) => t.key === "1")!.blackboard;
    const second = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill, configuration, tables),
        pulse: {
            main: value(first, "attack@ep_damage_ratio"),
            secondary: value(first, "ep_damage_ratio"),
            radius: value(first, "range_radius"),
        },
        dream:
            second === undefined
                ? null
                : { speed: value(second, "attack_speed"), power: value(second, "value") },
        eliteScale: configuration.module === null ? 1 : value(trait, "ep_damage_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S2 = Extract<Parameters["skill"], { type: "S2" }>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
