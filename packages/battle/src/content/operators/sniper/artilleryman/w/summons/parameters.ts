import { secondsToTicks } from "../../../../../../core/tick.js";
import { value } from "../../../../../../data/blackboard.js";
import { record } from "../../../../../../data/json.js";
import type { Tables } from "../../../../../../data/tables.js";
import { parseGroupTags } from "../../../../../common/tags.js";
import { resolveAttributes } from "../../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../../common/parameters/configuration.js";
import { selectParts, type ModuleStage } from "../../../../common/parameters/module.js";
import { selectSkill, resolveSp } from "../../../../common/parameters/skill.js";
import { resolveTalents } from "../../../../common/parameters/talent.js";
import { resolveTrait } from "../../../../common/parameters/trait.js";
import { selectTrust } from "../../../../common/parameters/trust.js";

export const tokenId = "token_10008_cqbw_box";

export function resolve(
    configuration: Configuration & SkillSelection,
    tables: Tables,
    module: ModuleStage | null,
) {
    const token = record(tables.characters[tokenId], "W mine");
    const { id, level } = selectSkill(token, tables, configuration);
    if (id !== "sktok_cqbw_token") {
        throw new TypeError("invalid W mine skill");
    }

    const talents = resolveTalents(token, configuration, module, "TOKEN");
    const reward = talents.find((t) => t.key === "10");
    const [part] = selectParts(module, "TRAIT", "TOKEN");

    return {
        attributes: resolveAttributes(
            token,
            { elite: configuration.elite, level: configuration.level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        groupTags: parseGroupTags(token),
        lifetime: secondsToTicks(value(talents.find((t) => t.key === "1")!.blackboard, "duration")),
        blockedScale:
            part === undefined
                ? 1
                : value(
                      resolveTrait(part.overrideTraitDataBundle, configuration, null),
                      "atk_scale",
                  ),
        killSp: reward === undefined ? 0 : value(reward.blackboard, "sp"),
        id,
        sp: resolveSp(level, null),
        scale: value(level.blackboard, "atk_scale"),
        stunTicks: secondsToTicks(value(level.blackboard, "stun")),
    };
}

export type Parameters = ReturnType<typeof resolve>;
