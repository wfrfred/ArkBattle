import { secondsToTicks } from "../../../../../core/tick.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import type { Configuration, SkillSelection } from "../../../configuration.js";
import {
    resolveTrust,
    growth,
    resolveAttributes,
    selectSkill,
    selectTalents,
} from "../../../parameters.js";

export const operatorId = "char_208_melan";

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    if (configuration.skillIndex !== 0) {
        throw new TypeError("Melantha content requires her first skill");
    }
    if (configuration.module !== null) {
        throw new RangeError("selected module is unavailable for this operator");
    }

    const character = record(tables.characters[operatorId], "operator character record");
    const progression = growth(character, tables.ranges, configuration);
    const { phase } = progression;
    const trustFrame = resolveTrust(tables.favor, configuration.trust);
    const attributes = resolveAttributes(progression, configuration, null, trustFrame);
    const { id, level } = selectSkill(character, tables, configuration);
    const { blackboard, cost, duration, durationType, sp, trigger } = level;
    if (durationType !== "NONE") {
        throw new TypeError("Melantha content does not support AMMO skills");
    }

    const attackBonus = blackboard.find((entry) => entry.key === "atk")?.value;
    if (attackBonus === undefined || duration === -1) {
        throw new TypeError("Melantha's first skill requires an attack bonus and a duration");
    }

    const talentBonus =
        selectTalents(character, configuration, null)
            .find((talent) => talent.key === "1")
            ?.blackboard.find((entry) => entry.key === "atk")?.value ?? null;

    return {
        groupTags: parseGroupTags(character),
        attributes,
        attack: { range: phase.range },
        s1: {
            id,
            cost,
            durationTicks: secondsToTicks(duration, "skill duration"),
            sp,
            trigger,
            attackBonus,
        },
        talentBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;
