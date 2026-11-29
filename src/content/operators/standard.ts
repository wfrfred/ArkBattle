import { allyBursts } from "../../core/effects/elemental/index.js";
import type { TilePosition } from "../../core/geometry/coordinate.js";
import type { ProfessionDefinition } from "../../core/unit/capability/classification/index.js";
import { record } from "../../data/json.js";
import type { Tables } from "../../data/tables.js";
import * as capabilities from "../common/capabilities.js";
import { parseGroupTags } from "../common/tags.js";
import { blocker, deployable } from "./capabilities.js";
import type { Configuration, SkillSelection } from "./configuration.js";
import type { Operator } from "./operator.js";
import {
    growth,
    resolveAttributes,
    resolveTrust,
    selectModule,
    selectSkill,
    selectTalents,
    selectTrait,
    type Attributes,
    type Blackboard,
} from "./parameters.js";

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

export function value(blackboard: Blackboard, key: string): number {
    const entry = blackboard.find((item) => item.key === key);
    if (entry?.valueStr !== null) {
        throw new TypeError(`expected numeric blackboard value for ${key}`);
    }

    return entry.value;
}

export function baseUnit(
    id: string,
    profession: ProfessionDefinition,
    parameters: {
        readonly attributes: Attributes;
        readonly groupTags: readonly string[];
        readonly range: readonly TilePosition[];
    },
) {
    const { attributes, groupTags } = parameters;

    return {
        id,
        baseDeploymentCost: attributes.cost,
        classification: {
            type: "OPERATOR",
            side: "ALLY",
            ...profession,
            extraProfessions: [],
            groupTags,
        },
        targetable: capabilities.targetable("DEFAULT", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: parameters.range },
        blocker: blocker(attributes.blockCapacity),
        deployable: deployable(),
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
    } satisfies Omit<Operator["definition"], "hooks">;
}
