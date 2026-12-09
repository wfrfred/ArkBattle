import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { selectRange } from "../../../common/parameters/range.js";
import { resolveTalents, type Talent } from "../../../common/parameters/talent.js";
import { resolveSp } from "../../../common/parameters/skill.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_4016_kazema";

export const tokenId = "token_10022_kazema_shadow";

function talentScale(talents: readonly Talent[]) {
    const talent = talents.find(({ key }) => key === "1");
    if (talent === undefined) {
        throw new TypeError("missing Kazemaru appearance talent");
    }

    return value(talent.blackboard, "damage_scale");
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const standard = resolveStandard(operatorId, configuration, tables, ["uniequip_002_kazema"]);
    const { id, level } = standard.skill;
    const { blackboard, cost, duration } = level;
    const area = parseRange(tables.ranges, "x-4");
    const hpRatio = value(blackboard, "hp_ratio");
    const skill = (() => {
        if (id === "skchr_kazema_1") {
            return {
                type: "S1" as const,
                id,
                cost,
                sp: resolveSp(level, "ACTION"),
                hpRatio,
                scale: value(blackboard, "atk_scale"),
            };
        }
        if (id === "skchr_kazema_2") {
            const token = record(tables.characters[tokenId], "Kazemaru paper doll");

            return {
                type: "S2" as const,
                id,
                cost,
                sp: resolveSp(level, "TIME"),
                hpRatio,
                durationTicks: secondsToTicks(duration),
                attackBonus: value(blackboard, "atk"),
                paper: {
                    attributes: resolveAttributes(
                        token,
                        { elite: configuration.elite, level: configuration.level, potential: 1 },
                        selectTrust(tables.favor, 0),
                        null,
                    ),
                    range: selectRange(token, tables.ranges, configuration.elite),
                    damageScale: talentScale(resolveTalents(token, configuration, null, "TOKEN")),
                },
            };
        }

        throw new TypeError(`unsupported Kazemaru skill ${id}`);
    })();

    return {
        attributes: standard.attributes,
        groupTags: standard.groupTags,
        position: standard.position,
        range: standard.range,
        area,
        durationTicks: secondsToTicks(value(standard.trait, "duration")),
        dollAttackBonus: value(standard.trait, "atk"),
        damageScale: talentScale(standard.talents),
        skill,
    };
}

export type Parameters = ReturnType<typeof resolve>;
