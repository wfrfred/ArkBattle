import { secondsToTicks } from "../../../../../../core/tick.js";
import { value } from "../../../../../../data/blackboard.js";
import { record } from "../../../../../../data/json.js";
import type { Tables } from "../../../../../../data/tables.js";
import { parseGroupTags } from "../../../../../common/tags.js";
import { resolveAttributes } from "../../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../../common/parameters/configuration.js";
import { selectSkill, resolveSp } from "../../../../common/parameters/skill.js";
import { resolveTalents } from "../../../../common/parameters/talent.js";
import { selectTrust } from "../../../../common/parameters/trust.js";

export const tokenId = "token_10024_ebnhlz_rcube";

export function resolve(
    configuration: Configuration & SkillSelection,
    tables: Tables,
    necrosis: number | null,
) {
    const token = record(tables.characters[tokenId], "Ebenholz remnant");
    const { id, level } = selectSkill(token, tables, configuration);
    if (id !== "sktok_ebnhlz_token") {
        throw new TypeError("invalid Ebenholz remnant skill");
    }

    const talents = resolveTalents(token, configuration, null, "TOKEN");

    return {
        attributes: resolveAttributes(
            token,
            { elite: configuration.elite, level: configuration.level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        groupTags: parseGroupTags(token),
        lifetime: secondsToTicks(value(talents.find((t) => t.key === "1")!.blackboard, "duration")),
        necrosis,
        id,
        sp: resolveSp(level, null),
        scale: value(level.blackboard, "atk_scale"),
        force: value(level.blackboard, "force"),
    };
}

export type Parameters = ReturnType<typeof resolve>;
