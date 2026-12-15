import { secondsToTicks } from "../../../../../core/tick.js";
import { parseBlackboard, value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { ModuleStage } from "../../../common/parameters/module.js";
import { selectRange } from "../../../common/parameters/range.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, selectSkill, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_400_weedy";

export const tokenId = "token_10009_weedy_cannon";

const moduleX = "uniequip_002_weedy";
const moduleY = "uniequip_003_weedy";

function nitrogen({ id, level: { blackboard, range } }: SelectedSkill) {
    if (range === null) {
        throw new TypeError("missing nitrogen cannon range");
    }

    return {
        id,
        range,
        force: value(blackboard, "force"),
        scale: value(blackboard, "atk_scale"),
        durationTicks: secondsToTicks(value(blackboard, "duration")),
        powerPerTile: value(blackboard, "value"),
    };
}

function resolveSkill(
    selected: SelectedSkill,
    configuration: Configuration & SkillSelection,
    tables: Tables,
) {
    const { id, level } = selected;
    const { blackboard, cost } = level;
    const sp = resolveSp(level, "TIME");

    switch (id) {
        case "skchr_weedy_1":
            return {
                type: "S1" as const,
                id,
                sp,
                cost,
                scale: value(blackboard, "atk_scale"),
                force: value(blackboard, "force"),
                stunTicks: secondsToTicks(value(blackboard, "stun")),
            };

        case "skchr_weedy_2":
            return {
                type: "S2" as const,
                id,
                sp,
                cost,
                attack: value(blackboard, "atk"),
                interval: value(blackboard, "base_attack_time"),
                extend: value(blackboard, "ability_range_forward_extend"),
                force: value(blackboard, "base_force_level"),
            };

        case "skchr_weedy_3": {
            const remote = selectSkill(
                record(tables.characters[tokenId], "water cannon"),
                tables,
                configuration,
            );
            if (remote.id !== "sktok_weedy_token" || remote.level.cost !== 0) {
                throw new TypeError("unsupported water cannon skill");
            }

            return {
                type: "S3" as const,
                sp,
                cost,
                ...nitrogen(selected),
                distance: value(blackboard, "dist"),
                remote: nitrogen(remote),
            };
        }

        default:
            throw new TypeError("unsupported Weedy skill");
    }
}

function resolveCannon(
    configuration: Configuration,
    tables: Tables,
    module: ModuleStage | null,
    stock: number,
) {
    const token = record(tables.characters[tokenId], "water cannon");
    const talents = resolveTalents(token, configuration, module, "TOKEN");
    const lifetime = talents.find((t) => t.key === "1");
    if (!lifetime) {
        throw new TypeError("missing water cannon lifetime");
    }

    const boost = talents.find((t) => t.key === "2");
    const attack = talents.find((t) => t.key === "10");
    const panel = module?.tokenAttributeBlackboard[tokenId];
    const bonus =
        panel === undefined
            ? null
            : parseBlackboard(panel, "water cannon module", {
                  allowEmptyKeys: false,
                  allowMissingValueStr: false,
              });

    return {
        stock,
        attributes: resolveAttributes(
            token,
            { elite: configuration.elite, level: configuration.level, potential: 1 },
            selectTrust(tables.favor, 0),
            bonus === null ? null : { redeployTime: value(bonus, "respawn_time") },
        ),
        groupTags: parseGroupTags(token),
        range: selectRange(token, tables.ranges, configuration.elite),
        durationTicks: secondsToTicks(value(lifetime.blackboard, "duration")),
        boost:
            boost === undefined
                ? null
                : {
                      force: value(boost.blackboard, "base_force_level"),
                      intervalTicks: secondsToTicks(value(boost.blackboard, "interval")),
                      sp: value(boost.blackboard, "sp"),
                      range: parseRange(tables.ranges, boost.rangeId),
                      attack: attack === undefined ? 0 : value(attack.blackboard, "atk"),
                  },
    };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, range, skill, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleX, moduleY],
    );
    // PUS-Y replaces the displayed talent with an empty board. Supply still uses the base count.
    const cannon = resolveTalents(
        record(tables.characters[operatorId], "Weedy"),
        configuration,
        null,
        "OPERATOR",
    ).find((t) => t.key === "1");

    return {
        attributes,
        groupTags,
        range,
        position: "ALL" as const,
        skill: resolveSkill(skill, configuration, tables),
        cannon:
            cannon === undefined
                ? null
                : resolveCannon(configuration, tables, module, value(cannon.blackboard, "cnt")),
        refund: configuration.module?.id === moduleX ? value(trait, "value") : null,
        forceBonus:
            configuration.module?.id === moduleY
                ? { count: value(trait, "cnt"), force: value(trait, "base_force_level") }
                : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Cannon = NonNullable<Parameters["cannon"]>;

export type Skill = Parameters["skill"];
