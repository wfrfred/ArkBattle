import type { Unit } from "../../../core/unit/index.js";
import {
    blocker as blocking,
    sides,
    type Blocker,
} from "../../../core/unit/capability/blocking/index.js";
import {
    hasClassification,
    hasGroupTag,
    type Classification,
    type ProfessionDefinition,
} from "../../../core/unit/capability/classification/index.js";
import type { Deployable } from "../../../core/unit/capability/deployable/index.js";
import type { Elemental } from "../../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../core/unit/capability/offense/index.js";
import type { Range } from "../../../core/unit/capability/range/index.js";
import type { Targetable } from "../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";

import { allyBursts } from "../../../core/effects/elemental/index.js";
import { calculateOffset } from "../../../core/battle/blocking/index.js";
import type { TilePosition } from "../../../core/geometry/coordinate.js";
import * as capabilities from "../../common/capabilities.js";
import type { Attributes } from "./parameters/attributes.js";

export type Operator = Unit &
    Classification<"OPERATOR"> &
    Vitality &
    Elemental &
    Offense &
    Blocker &
    Targetable &
    Layer &
    Hitbox &
    Facing &
    Occupancy &
    Range &
    Deployable & {
        readonly definition: { readonly baseDeploymentCost: number };
    };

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
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: parameters.range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocking.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        deployable: { retreatRestrictions: [], refund: { rate: 0.5, limit: "BASE_COST" } },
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

export function alliedGroup(unit: Unit, tag: string): boolean {
    return (
        hasClassification(unit) &&
        unit.definition.classification.type === "OPERATOR" &&
        unit.definition.classification.side === "ALLY" &&
        hasGroupTag(unit, tag)
    );
}
