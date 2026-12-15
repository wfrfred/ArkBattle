import { secondsToTicks } from "../../../../../core/tick.js";
import type { Tables } from "../../../../../data/tables.js";
import { denseArray, record } from "../../../../../data/json.js";
import { value } from "../../../../../data/blackboard.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_4037_demetr";

export const tokenId = "token_10065_demetr_dmtpos";

function resolveSkill(
    { id, level }: SelectedSkill,
    configuration: Configuration & SkillSelection,
    tables: Tables,
) {
    const { blackboard, cost, range, duration } = level;

    switch (id) {
        case "skchr_demetr_1":
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                scale: value(blackboard, "atk_scale"),
            };

        case "skchr_demetr_2":
            if (range === null) {
                throw new TypeError(`missing skill range for ${id}`);
            }

            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                range,
                scale: value(blackboard, "attack@atk_scale"),
                targets: value(blackboard, "attack@max_target"),
                speed: value(blackboard, "attack_speed"),
            };

        case "skchr_demetr_3": {
            const slots = denseArray(
                record(tables.characters[operatorId], "Bellone").skills,
                "Bellone skills",
            );
            if (
                record(slots[configuration.skillIndex], "Bellone S3").overrideTokenKey !== tokenId
            ) {
                throw new TypeError("unsupported Bellone token");
            }

            const bond = resolveAttributes(
                record(tables.characters[tokenId], "Bond"),
                { elite: configuration.elite, level: configuration.level, potential: 1 },
                selectTrust(tables.favor, 0),
                null,
            );

            return {
                type: "S3" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                durationTicks: secondsToTicks(duration),
                bond,
                attack: value(blackboard, "attack@demetr_s3[bonus].atk"),
                speed: value(blackboard, "attack@demetr_s3[bonus].attack_speed"),
                chance: value(blackboard, "attack@demetr_s3[bonus].prob"),
                scale: value(blackboard, "attack@demetr_s3[bonus].prob_atk_scale"),
                checks: value(blackboard, "attack@demetr_s3[target_timer].time_stack"),
                interval: secondsToTicks(
                    value(blackboard, "attack@demetr_s3[target_timer].interval"),
                ),
                listenTicks: secondsToTicks(value(blackboard, "attack@finish_listener_duration")),
            };
        }

        default:
            throw new TypeError(`unknown Bellone skill ${id}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait } = resolveStandard(
        operatorId,
        configuration,
        tables,
        ["uniequip_002_demetr"],
    );
    const tactics = talents.find((talent) => talent.key === "1")?.blackboard;
    const instinct = talents.find((talent) => talent.key === "2")?.blackboard;

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill, configuration, tables),
        tactics:
            tactics === undefined
                ? null
                : {
                      defense: value(tactics, "attack@def"),
                      limit: value(tactics, "attack@limited_stack_cnt"),
                      extended: value(tactics, "attack@s2_limited_stack_cnt"),
                      durationTicks: secondsToTicks(value(tactics, "attack@def_dec_duration")),
                      maxBonus: value(tactics, "max_add_on_scale"),
                      fullBonusRatio: value(tactics, "max_hp_ratio"),
                  },
        instinct:
            instinct === undefined
                ? null
                : {
                      initial: value(instinct, "init_prob"),
                      step: value(instinct, "dec_prob"),
                      steps: value(instinct, "trig_cnt"),
                  },
        speed: configuration.module === null ? null : value(trait, "attack_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
