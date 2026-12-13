import { secondsToTicks } from "../../../../../../../core/tick.js";
import { parseBlackboard, value } from "../../../../../../../data/blackboard.js";
import { record } from "../../../../../../../data/json.js";
import type { Tables } from "../../../../../../../data/tables.js";
import { parseGroupTags } from "../../../../../../common/tags.js";
import { resolveAttributes } from "../../../../../common/parameters/attributes.js";
import { selectCandidate } from "../../../../../common/parameters/candidate.js";
import type {
    Configuration,
    SkillSelection,
} from "../../../../../common/parameters/configuration.js";
import { selectParts, type ModuleStage } from "../../../../../common/parameters/module.js";
import { selectSkill, resolveSp } from "../../../../../common/parameters/skill.js";
import { selectTrust } from "../../../../../common/parameters/trust.js";

export const tokenId = "token_10019_nearl2_sword";

function blockedScale(module: ModuleStage | null, configuration: Configuration) {
    const [part] = selectParts(module, "TRAIT", "TOKEN");
    if (part === undefined) {
        return null;
    }

    const bundle = record(part.overrideTraitDataBundle, "Blazing Sun trait");
    const candidate = selectCandidate(bundle.candidates, configuration);
    if (candidate === undefined) {
        throw new TypeError("missing Blazing Sun trait candidate");
    }

    const trait = parseBlackboard(candidate.blackboard, "Blazing Sun trait", {
        allowEmptyKeys: false,
        allowMissingValueStr: false,
    });

    return value(trait, "atk_scale");
}

export function resolve(
    configuration: Configuration & SkillSelection,
    tables: Tables,
    module: ModuleStage | null,
) {
    const token = record(tables.characters[tokenId], "Blazing Sun");
    const { id, level } = selectSkill(token, tables, configuration);
    if (id !== "sktok_nearl2_3" || level.range === null) {
        throw new TypeError("invalid Blazing Sun skill");
    }

    return {
        attributes: resolveAttributes(
            token,
            { elite: configuration.elite, level: configuration.level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        groupTags: parseGroupTags(token),
        blockedScale: blockedScale(module, configuration),
        id,
        sp: resolveSp(level, null),
        pulse: {
            range: level.range,
            scale: value(level.blackboard, "atk_scale"),
            stunTicks: secondsToTicks(value(level.blackboard, "stun")),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;
