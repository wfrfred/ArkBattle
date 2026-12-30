import type { Unit } from "../../../core/unit/index.js";
import {
    blocker as blocking,
    sides,
    type Blocker,
} from "../../../core/unit/capability/blocking/index.js";
import {
    type Ownership,
    type Sided,
    type ProfessionCapability,
    type Profession,
    type ProfessionPair,
    type Tags,
} from "../../../core/unit/capability/classification/index.js";
import { get as getTile } from "../../../core/battlefield/map/map.js";
import { normal } from "../../terrain/condition.js";
import type {
    Deployable,
    PlacementRestriction,
} from "../../../core/unit/capability/deployable/index.js";
import type { Elemental } from "../../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../core/unit/capability/offense/index.js";
import type {
    Definition as RangeDefinition,
    Range,
} from "../../../core/unit/capability/range/index.js";
import type { Targetable } from "../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";

import { allyBursts } from "../../../core/effects/elemental/index.js";
import { calculateOffset } from "../../../core/battle/blocking/index.js";
import type { TilePosition } from "../../../core/geometry/coordinate.js";
import * as capabilities from "../../common/capabilities.js";
import type { Attributes } from "./parameters/attributes.js";
import type { Placement } from "../../../core/placement.js";

export type Operator = Unit &
    Ownership &
    Sided &
    ProfessionCapability<Profession> &
    Tags &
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
    Deployable;

export interface OperatorRange extends RangeDefinition {
    readonly phaseTiles?: readonly TilePosition[];
}

export function phaseRange(unit: Unit & Range): readonly TilePosition[] {
    const range: OperatorRange = unit.definition.range;

    return range.phaseTiles ?? range.tiles;
}

export function operatorPlacement(placement: Placement): PlacementRestriction {
    return {
        allows(field, { destination }) {
            const { state } = getTile(field.map, destination.tile)!;

            return (
                (placement === "ALL" ||
                    state.placement === placement ||
                    state.placement === "ALL") &&
                (state.siteCondition === null || state.siteCondition === normal)
            );
        },
    };
}

export function baseUnit(
    id: string,
    profession: ProfessionPair<Profession>,
    parameters: {
        readonly attributes: Attributes;
        readonly groupTags: readonly string[];
        readonly range: readonly TilePosition[];
        readonly rangeOverride?: readonly TilePosition[] | null;
        readonly position: Placement;
    },
) {
    const { attributes, groupTags, position, range, rangeOverride } = parameters;
    const attackRange: OperatorRange = rangeOverride
        ? { tiles: rangeOverride, phaseTiles: range }
        : { tiles: range };

    return {
        id,
        side: { value: "ALLY" },
        ownership: {},
        profession: { ...profession, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: attackRange,
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocking.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        deployable: {
            placement: position,
            placementRestrictions: [
                { id: "operator/placement", group: null, value: operatorPlacement(position) },
            ],
            retreatRestrictions: [],
            refund: { rate: 0.5, limit: "BASE_COST" },
        },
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
