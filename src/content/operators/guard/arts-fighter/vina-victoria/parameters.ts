import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectRange } from "../../../common/parameters/range.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_1019_siege2";

export const tokenId = "token_10040_siege2_vlion";

const moduleX = "uniequip_002_siege2";
const moduleY = "uniequip_003_siege2";

function resolveSkill({ id, level }: SelectedSkill, configuration: Configuration, tables: Tables) {
    const { cost, blackboard, range } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_siege2_1":
            if (range === null) {
                throw new TypeError("Missing Vina S1 area");
            }

            return { ...base, type: "S1" as const, range, scale: value(blackboard, "atk_scale") };

        case "skchr_siege2_2":
            if (range === null) {
                throw new TypeError("Missing Vina S2 range");
            }

            return {
                ...base,
                type: "S2" as const,
                range,
                attack: value(blackboard, "atk"),
                targets: value(blackboard, "attack@max_target"),
                threshold: value(blackboard, "buff_stack_cnt"),
                speed: value(blackboard, "sp_recovery_per_sec"),
            };

        case "skchr_siege2_3": {
            const token = record(tables.characters[tokenId], "Golden Vow");

            return {
                ...base,
                type: "S3" as const,
                attack: value(blackboard, "atk"),
                targets: value(blackboard, "attack@max_target"),
                intervalTicks: value(blackboard, "base_attack_time") * TICKS_PER_SECOND,
                durationTicks: secondsToTicks(level.duration),
                vow: {
                    attributes: resolveAttributes(
                        token,
                        { elite: configuration.elite, level: configuration.level, potential: 1 },
                        selectTrust(tables.favor, 0),
                        null,
                    ),
                    range: selectRange(token, tables.ranges, configuration.elite),
                },
            };
        }

        default:
            throw new TypeError(`Unsupported Vina skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { module } = configuration;
    if (module?.id === moduleY && module.level > 1) {
        throw new RangeError(
            `unsupported module ${moduleY} stage ${module.level} for ${operatorId}`,
        );
    }

    const standard = resolveStandard(operatorId, configuration, tables, [moduleX, moduleY]);
    const { attributes, groupTags, position, range, talents, trait } = standard;
    const protection = talents.find(({ key }) => key === "1");
    const firstHit = talents.find(({ key }) => key === "2");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(standard.skill, configuration, tables),
        area: parseRange(tables.ranges, "x-4"),
        aura:
            protection === undefined
                ? null
                : {
                      attack: value(protection.blackboard, "atk"),
                      reduction: value(protection.blackboard, "damage_resistance"),
                  },
        trembleTicks:
            firstHit === undefined
                ? null
                : secondsToTicks(value(firstHit.blackboard, "not_combat")),
        freeSpeed: module?.id === moduleX ? value(trait, "attack_speed") : 0,
        fragile: module?.id === moduleY ? value(trait, "damage_scale") - 1 : 0,
    };
}

export type Parameters = ReturnType<typeof resolve>;
