import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { resolveTrait } from "../trait.js";

export const operatorId = "char_1046_sbell2";

export const tokenId = "token_10058_sbell2_icetgt";

function resolveSkill(
    { id, level }: SelectedSkill,
    { elite, level: operatorLevel }: Configuration,
    tables: Tables,
) {
    const { blackboard: b, range, cost, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_sbell2_1":
            return {
                ...base,
                type: "S1" as const,
                scale: value(b, "atk_scale"),
                coldTicks: secondsToTicks(value(b, "cold")),
                force: value(b, "force"),
                steps: value(b, "trig_cnt"),
            };

        case "skchr_sbell2_2": {
            const token = record(tables.characters[tokenId], "frozen protection target");

            return {
                ...base,
                type: "S2" as const,
                scale: value(b, "attack@atk_scale_s2"),
                pulse: value(b, "talent@s2_magic_scale"),
                limit: value(b, "talent@max_cast_tile_count"),
                coldTicks: secondsToTicks(value(b, "talent@cold")),
                token: {
                    attributes: resolveAttributes(
                        token,
                        { elite, level: operatorLevel, potential: 1 },
                        selectTrust(tables.favor, 0),
                        null,
                    ),
                    groupTags: parseGroupTags(token),
                },
            };
        }

        case "skchr_sbell2_3":
            if (!range) {
                throw new TypeError("missing Pramanix S3 range");
            }

            return {
                ...base,
                type: "S3" as const,
                range,
                durationTicks: secondsToTicks(duration),
                attack: value(b, "atk"),
                speed: value(b, "attack_speed"),
                penetration: value(b, "magic_resist_penetrate_fixed"),
                attractTicks: secondsToTicks(value(b, "attract_time")),
                interval: secondsToTicks(value(b, "interval")),
                scale: value(b, "attack@atk_scale_s3"),
            };

        default:
            throw new TypeError(`unsupported Pramanix the Prerita skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, position, range, groupTags, skill, trait, talents } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_sbell2"],
    );
    const snow = talents.find((t) => t.key === "1")?.blackboard;
    if (!snow) {
        throw new TypeError("missing snowfall talent");
    }

    const blessing = talents.find((t) => t.key === "2")?.blackboard;

    return {
        attributes,
        position,
        range,
        groupTags,
        trait: resolveTrait(trait, talents),
        skill: resolveSkill(skill, configuration, tables),
        snow: {
            interval: secondsToTicks(value(snow, "interval")),
            max: value(snow, "max_cast_cnt"),
            slow: value(snow, "move_speed"),
            scale: value(snow, "talent_magic_scale"),
            initial: value(snow, "first_snow"),
        },
        blessing: blessing
            ? {
                  heal: value(blessing, "hp_ratio"),
                  coldTicks: secondsToTicks(value(blessing, "cold")),
                  selfTicks: secondsToTicks(value(blessing, "freeze")),
                  enemyTicks: secondsToTicks(value(blessing, "c2e_freeze")),
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S2 = Extract<Parameters["skill"], { type: "S2" }>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
