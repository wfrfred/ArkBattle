import { record } from "../../../../data/json.js";
import type { Tables } from "../../../../data/tables.js";
import { parseGroupTags } from "../../../common/tags.js";
import type { Configuration, SkillSelection } from "./configuration.js";
import { growth, resolveAttributes, resolveTrust } from "./growth.js";
import { selectModule } from "./module.js";
import { selectSkill } from "./skill.js";
import { selectTalents, selectTrait } from "./talent.js";

export function resolveStandard(
    operatorId: string,
    configuration: Configuration & SkillSelection,
    tables: Tables,
    supportedModules: readonly string[],
) {
    const selection = configuration.module;
    if (selection !== null && !supportedModules.includes(selection.id)) {
        throw new RangeError(`unsupported module ${selection.id} for ${operatorId}`);
    }

    const character = record(tables.characters[operatorId], "operator record");
    const progression = growth(character, tables.ranges, configuration);
    const trust = resolveTrust(tables.favor, configuration.trust);
    const module = selectModule(operatorId, tables, configuration, trust);

    return {
        attributes: resolveAttributes(progression, configuration, module, trust),
        groupTags: parseGroupTags(character),
        range: progression.phase.range,
        skill: selectSkill(character, tables, configuration),
        talents: selectTalents(character, configuration, module),
        trait: selectTrait(configuration, module, character.trait),
        module,
    };
}
