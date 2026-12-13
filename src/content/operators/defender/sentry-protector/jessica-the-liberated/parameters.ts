import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { parseBlackboard, value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { ModuleStage } from "../../../common/parameters/module.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents, type Talent } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_1034_jesca2";

export const tokenId = "token_10032_jesca2_jckshd";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, cost } = level;
    const base = { id, cost, sp: resolveSp(level, "TIME"), attack: value(blackboard, "atk") };

    switch (id) {
        case "skchr_jesca2_1":
            return {
                ...base,
                type: "S1" as const,
                defense: value(blackboard, "def"),
                extraTicks: secondsToTicks(value(blackboard, "duration")),
            };

        case "skchr_jesca2_2":
            if (level.range === null) {
                throw new TypeError("Jessica S2 requires a skill range");
            }

            return {
                ...base,
                type: "S2" as const,
                range: level.range,
                durationTicks: secondsToTicks(level.duration),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                dodgeChance: value(blackboard, "prob"),
            };

        case "skchr_jesca2_3": {
            const ammo = value(blackboard, "attack@trigger_time");
            assertPositiveSafeInteger(ammo, "Jessica S3 ammunition");

            return {
                ...base,
                type: "S3" as const,
                ammo,
                defense: value(blackboard, "jesca2_s_3[def].def"),
                shieldDefense: value(blackboard, "jesca2_s_3_token[def].def"),
                forward: value(blackboard, "ability_range_forward_extend"),
                intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
                bomb: {
                    stunTicks: secondsToTicks(value(blackboard, "attack@extrabomb.stun")),
                    scale: value(blackboard, "attack@extrabomb.atk_scale"),
                    radius: value(blackboard, "attack@extrabomb.projectile_range"),
                },
            };
        }

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

function resolveCharge(talent: Talent | undefined) {
    if (talent === undefined) {
        return null;
    }

    const { blackboard } = talent;

    return {
        sp: value(blackboard, "sp"),
        probability: value(blackboard, "prob"),
        reduction: blackboard.some((entry) => entry.key === "respawn_time")
            ? {
                  ticks: secondsToTicks(value(blackboard, "respawn_time")),
                  limit: secondsToTicks(value(blackboard, "respawn_time_max")),
              }
            : null,
    };
}

function resolveShield(
    configuration: Configuration,
    tables: Tables,
    module: ModuleStage | null,
    talents: readonly Talent[],
) {
    const token = record(tables.characters[tokenId], "Mobile Riot Shield");
    const panel = module?.tokenAttributeBlackboard[tokenId];
    const bonus =
        panel === undefined
            ? null
            : parseBlackboard(panel, "Mobile Riot Shield module", {
                  allowEmptyKeys: false,
                  allowMissingValueStr: false,
              });
    const support = talents.find((t) => t.key === "1");
    const lifetime = resolveTalents(token, configuration, module, "TOKEN").find(
        (t) => t.key === "1",
    );
    if (!support || !lifetime) {
        throw new TypeError("missing Mobile Riot Shield talent");
    }

    return {
        attributes: resolveAttributes(
            token,
            { elite: configuration.elite, level: configuration.level, potential: 1 },
            selectTrust(tables.favor, 0),
            bonus === null ? null : { maxHp: value(bonus, "max_hp"), defense: value(bonus, "def") },
        ),
        groupTags: parseGroupTags(token),
        taunt: value(lifetime.blackboard, "taunt_level"),
        durationTicks: secondsToTicks(value(lifetime.blackboard, "duration")),
        defense: value(support.blackboard, "def"),
        range: parseRange(tables.ranges, "b-1"),
        charge: resolveCharge(talents.find((t) => t.key === "2")),
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, [
            "uniequip_002_jesca2",
            "uniequip_003_jesca2",
        ]);

    return {
        attributes,
        range,
        groupTags,
        position,
        skill: resolveSkill(skill),
        reveal: talents.some((t) => t.key === "10"),
        forward: trait.find((entry) => entry.key === "ability_range_forward_extend")?.value ?? 0,
        shield: resolveShield(configuration, tables, module, talents),
    };
}

export type Parameters = ReturnType<typeof resolve>;
