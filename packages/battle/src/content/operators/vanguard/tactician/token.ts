import { calculateOffset } from "../../../../core/battle/blocking/index.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import type { State as BattlefieldState } from "../../../../core/battlefield/state.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../core/geometry/range.js";
import type { Placement } from "../../../../core/placement.js";
import { blocker, sides } from "../../../../core/unit/capability/blocking/index.js";
import type { PlacementRestriction } from "../../../../core/unit/capability/deployable/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRangeTiles } from "../../../../core/unit/capability/range/index.js";
import { denseArray, nonemptyString, record } from "../../../../data/json.js";
import type { Tables } from "../../../../data/tables.js";
import * as capabilities from "../../../common/capabilities.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import { resolveAttributes, type Attributes } from "../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../common/parameters/configuration.js";
import type { ModuleStage } from "../../common/parameters/module.js";
import { selectRange } from "../../common/parameters/range.js";
import { parsePlacement } from "../../common/parameters/resolve.js";
import { parseSkillLevel, type SelectedSkill } from "../../common/parameters/skill.js";
import { resolveTalents, type Talent } from "../../common/parameters/talent.js";
import { selectTrust } from "../../common/parameters/trust.js";

export interface TokenParameters {
    readonly position: Placement;
    readonly attributes: Attributes;
    readonly range: readonly TilePosition[];
}

export interface ResolvedToken extends TokenParameters {
    readonly talents: readonly Talent[];
    readonly skill: SelectedSkill;
}

export function resolveToken(
    tokenId: string,
    configuration: Configuration & SkillSelection,
    tables: Tables,
    module: ModuleStage | null,
): ResolvedToken {
    const token = record(tables.characters[tokenId], "reinforcement");
    const { elite, level, skillIndex, skillLevel } = configuration;
    const slot = record(
        denseArray(token.skills, "reinforcement skills")[skillIndex],
        "reinforcement skill",
    );
    const id = nonemptyString(slot.skillId, "reinforcement skill identity");
    const skill = record(tables.skills[id], "reinforcement skill record");
    const levels = denseArray(skill.levels, "reinforcement skill levels");
    // Token 没有独立升级材料，固定一档或跟随主人已验证的技能等级。
    const selected = record(
        levels[levels.length === 1 ? 0 : skillLevel - 1],
        "reinforcement skill level",
    );

    return {
        position: parsePlacement(token.position),
        attributes: resolveAttributes(
            token,
            { elite, level, potential: 1 },
            selectTrust(tables.favor, 0),
            null,
        ),
        range: selectRange(token, tables.ranges, elite),
        talents: resolveTalents(token, configuration, module, "TOKEN"),
        skill: { id, level: parseSkillLevel(selected, tables.ranges) },
    };
}

export function lowlandSite(field: BattlefieldState, position: TilePosition): boolean {
    const tile = getTile(field.map, position);

    return (
        tile?.state.elevation === "LOWLAND" &&
        (tile.state.placement === "MELEE" || tile.state.placement === "ALL") &&
        (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
    );
}

export function allSite(field: BattlefieldState, position: TilePosition): boolean {
    const tile = getTile(field.map, position);

    return (
        tile !== undefined &&
        tile.state.placement !== "NONE" &&
        (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
    );
}

const rallyPoint: PlacementRestriction = {
    allows(_field, { destination, owner }) {
        return (
            owner?.lifecycle === "ACTIVE" &&
            hasRange(owner) &&
            hasOccupancy(owner) &&
            destination.direction === null &&
            containsTile(
                owner.occupancy.tile,
                resolveRangeTiles(owner),
                owner.occupancy.direction,
            )(destination.tile)
        );
    },
};

export function baseToken(
    tokenId: string,
    parameters: TokenParameters,
    site: typeof lowlandSite,
    kind: "RALLY" | "DERIVED",
) {
    const { attributes } = parameters;
    const terrain: PlacementRestriction = {
        allows: (field, { destination }) =>
            site(field, destination.tile) && at(field, destination.tile)?.support == null,
    };

    return {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: [], filters: [] },
        targetable: capabilities.targetable("DEFAULT", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: parameters.range },
        blocker: {
            calculateOffset,
            capacity: attributes.blockCapacity,
            rule: blocker.ground,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        deployable: {
            placement: parameters.position,
            placementRestrictions: [
                { id: "tactician/site", group: null, value: terrain },
                ...(kind === "RALLY"
                    ? [{ id: "tactician/rally-point", group: null, value: rallyPoint }]
                    : []),
            ],
            retreatRestrictions: [],
            refund: null,
        },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
    } as const;
}
