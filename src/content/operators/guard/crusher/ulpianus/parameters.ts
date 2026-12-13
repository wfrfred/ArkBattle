import { secondsToTicks } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { denseArray, record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { resolveModule } from "../module.js";

export const operatorId = "char_4145_ulpia";

export const tokenId = "token_10039_ulpia_block";

function resolveSkill(
    { id, level }: SelectedSkill,
    configuration: Configuration & SkillSelection,
    tables: Tables,
) {
    const { blackboard, cost, range, duration } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME") };

    switch (id) {
        case "skchr_ulpia_1":
            if (!range) {
                throw new TypeError("missing Ulpianus S1 range");
            }

            return {
                ...base,
                type: "S1" as const,
                range,
                scale: value(blackboard, "atk_scale"),
                targets: value(blackboard, "max_target"),
                force: value(blackboard, "force"),
            };

        case "skchr_ulpia_2":
            return {
                ...base,
                type: "S2" as const,
                attack: value(blackboard, "atk"),
                maxHp: value(blackboard, "max_hp"),
                block: value(blackboard, "block_cnt"),
                talentScale: value(blackboard, "talent_scale"),
            };

        case "skchr_ulpia_3": {
            if (!range) {
                throw new TypeError("missing Ulpianus S3 range");
            }

            const slots = denseArray(
                record(tables.characters[operatorId], "Ulpianus").skills,
                "Ulpianus skills",
            );
            if (
                record(slots[configuration.skillIndex], "Ulpianus S3").overrideTokenKey !== tokenId
            ) {
                throw new TypeError("unsupported Ulpianus token");
            }

            const marker = resolveAttributes(
                record(tables.characters[tokenId], "Direction"),
                { elite: configuration.elite, level: configuration.level, potential: 1 },
                selectTrust(tables.favor, 0),
                null,
            );

            return {
                ...base,
                type: "S3" as const,
                range,
                marker,
                durationTicks: secondsToTicks(duration),
                attack: value(blackboard, "atk"),
                maxHp: value(blackboard, "max_hp"),
                scale: value(blackboard, "atk_scale"),
                radius: value(blackboard, "projectile_range"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };
        }

        default:
            throw new TypeError(`unknown Ulpianus skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_ulpia", "uniequip_003_ulpia"],
    );
    const healing = talents.find((t) => t.key === "2")?.blackboard;
    const blood = talents.find((t) => t.key === "1")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        module: resolveModule(trait),
        skill: resolveSkill(skill, configuration, tables),
        healing: healing
            ? {
                  threshold: value(healing, "hp_ratio"),
                  high: value(healing, "value1"),
                  low: value(healing, "value2"),
              }
            : null,
        blood: blood
            ? {
                  limit: value(blood, "max_stack_cnt"),
                  attack: value(blood, "atk"),
                  maxHp: value(blood, "max_hp"),
                  allies: {
                      attack: value(blood, "ulpia_t_1[abyssal].atk"),
                      maxHp: value(blood, "ulpia_t_1[abyssal].max_hp"),
                      limit: value(blood, "ulpia_t_1[abyssal].max_stack_cnt"),
                  },
                  sharedKills: blood.some((entry) => entry.key === "block_cnt")
                      ? {
                            block: value(blood, "block_cnt"),
                            threshold: value(blood, "add_block_cnt_stack_cnt"),
                        }
                      : null,
              }
            : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S1 = Extract<Parameters["skill"], { type: "S1" }>;

export type S2 = Extract<Parameters["skill"], { type: "S2" }>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
