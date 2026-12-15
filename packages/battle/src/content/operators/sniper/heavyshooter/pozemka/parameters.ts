import { secondsToTicks } from "../../../../../core/tick.js";
import { parseBlackboard, value, type Blackboard } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectRange } from "../../../common/parameters/range.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, selectSkill, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_4055_bgsnow";

export const tokenId = "token_10026_bgsnow_subbow";

const moduleY = "uniequip_002_bgsnow";
const moduleX = "uniequip_003_bgsnow";

function iamb(blackboard: Blackboard) {
    return {
        attack: value(blackboard, "atk"),
        chance: value(blackboard, "prob"),
        scale: value(blackboard, "atk_scale"),
    };
}

function resolveSkill({ id, level }: SelectedSkill, token: SelectedSkill) {
    const { blackboard, cost, range } = level;
    const hidden = { id: token.id, sp: resolveSp(token.level, null), cost: token.level.cost };
    const board = token.level.blackboard;
    if (id === "skchr_bgsnow_1" && token.id === "sktok_bgsnow_1") {
        return {
            type: "S1" as const,
            id,
            cost,
            sp: resolveSp(level, "ACTION"),
            ...iamb(blackboard),
            token: { ...hidden, ...iamb(board) },
        };
    }

    if (range === null) {
        throw new TypeError("missing Pozemka skill range");
    }

    const base = { id, cost, range, sp: resolveSp(level, "TIME") };
    if (id === "skchr_bgsnow_2" && token.id === "sktok_bgsnow_2") {
        return {
            type: "S2" as const,
            ...base,
            scale: value(blackboard, "atk_scale"),
            token: {
                ...hidden,
                scale: value(board, "atk_scale"),
                redeploy: value(board, "respawn_time"),
            },
        };
    }
    if (id === "skchr_bgsnow_3" && token.id === "sktok_bgsnow_3" && token.level.range !== null) {
        return {
            type: "S3" as const,
            ...base,
            durationTicks: secondsToTicks(level.duration),
            intervalTicks: secondsToTicks(value(blackboard, "base_attack_time")),
            scale: value(blackboard, "atk_scale"),
            frontScale: value(blackboard, "bgsnow_s_3[atk_up].atk_scale"),
            token: {
                ...hidden,
                range: token.level.range,
                scale: value(board, "attack@atk_scale"),
                intervalTicks: secondsToTicks(value(board, "base_attack_time")),
            },
        };
    }

    throw new TypeError("unsupported Pozemka and Typewriter skill pair");
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, range, groupTags, position, skill, trait, module } = resolveStandard(
        operatorId,
        configuration,
        tables,
        [moduleY, moduleX],
    );
    const token = record(tables.characters[tokenId], "Typewriter");
    const talents = resolveTalents(token, configuration, module, "TOKEN");
    const lifetime = talents.find((t) => t.key === "1");
    if (!lifetime) {
        throw new TypeError("missing Typewriter lifetime");
    }

    const weakness = talents.find((t) => t.key === "2")?.blackboard;
    const panel = module?.tokenAttributeBlackboard[tokenId];
    const bonus =
        panel === undefined
            ? null
            : parseBlackboard(panel, "Typewriter module", {
                  allowEmptyKeys: false,
                  allowMissingValueStr: false,
              });
    const selected = configuration.module;
    const wide = selected?.id === moduleX && selected.level >= 2;

    return {
        attributes,
        range,
        groupTags,
        position,
        focus: parseRange(tables.ranges, "5-1"),
        arcY: selected?.id === moduleY ? value(trait, "atk_scale") : null,
        skill: resolveSkill(skill, selectSkill(token, tables, configuration)),
        typewriter: {
            attributes: resolveAttributes(
                token,
                { elite: configuration.elite, level: configuration.level, potential: 1 },
                selectTrust(tables.favor, 0),
                bonus === null ? null : { attack: value(bonus, "atk") },
            ),
            groupTags: parseGroupTags(token),
            range: selectRange(token, tables.ranges, configuration.elite),
            durationTicks: secondsToTicks(value(lifetime.blackboard, "interval")),
            weakness:
                weakness === undefined
                    ? null
                    : {
                          range: parseRange(tables.ranges, wide ? "x-4" : "x-5"),
                          durationTicks: secondsToTicks(value(weakness, "duration")),
                          near: value(weakness, "bgsnow_token[def_down]_2.def"),
                          far: value(weakness, "bgsnow_token[def_down]_1.def"),
                      },
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Skill = Parameters["skill"];
