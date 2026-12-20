import { record } from "../../../../data/json.js";
import type { Tables } from "../../../../data/tables.js";
import type { Placement } from "../../../../core/placement.js";
import { parseGroupTags } from "../../../common/tags.js";
import type { Configuration, SkillSelection } from "./configuration.js";
import { resolveAttributes } from "./attributes.js";
import { selectTrust } from "./trust.js";
import { selectRange } from "./range.js";
import { selectModule } from "./module.js";
import { selectSkill } from "./skill.js";
import { resolveTalents } from "./talent.js";
import { resolveTrait } from "./trait.js";

export function parsePlacement(value: unknown): Placement {
    if (value !== "NONE" && value !== "MELEE" && value !== "RANGED" && value !== "ALL") {
        throw new TypeError("unsupported character position");
    }

    return value;
}

export class UnsupportedModuleError extends RangeError {}

export function resolveStandard(
    operatorId: string,
    configuration: Configuration & SkillSelection,
    tables: Tables,
    supportedModules: readonly string[],
) {
    const selection = configuration.module;
    if (selection !== null && !supportedModules.includes(selection.id)) {
        throw new UnsupportedModuleError(`unsupported module ${selection.id} for ${operatorId}`);
    }

    const character = record(tables.characters[operatorId], "operator record");
    const position = parsePlacement(character.position);
    if (position === "NONE") {
        throw new TypeError("ordinary operator requires deployment position");
    }

    const trust = selectTrust(tables.favor, configuration.trust);
    const module = selectModule(operatorId, tables, configuration, trust);

    return {
        attributes: resolveAttributes(character, configuration, trust, module?.attributes ?? null),
        groupTags: parseGroupTags(character),
        position,
        range: selectRange(character, tables.ranges, configuration.elite),
        skill: selectSkill(character, tables, configuration),
        talents: resolveTalents(character, configuration, module, "OPERATOR"),
        trait: resolveTrait(character.trait ?? null, configuration, module),
        module,
    };
}
