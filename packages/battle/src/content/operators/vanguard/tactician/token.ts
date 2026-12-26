import { calculateOffset } from "../../../../core/battle/blocking/index.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import type { Placement } from "../../../../core/placement.js";
import { blocker, sides } from "../../../../core/unit/capability/blocking/index.js";
import { denseArray, nonemptyString, record } from "../../../../data/json.js";
import type { Tables } from "../../../../data/tables.js";
import * as capabilities from "../../../common/capabilities.js";
import { resolveAttributes, type Attributes } from "../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../common/parameters/configuration.js";
import type { ModuleStage } from "../../common/parameters/module.js";
import { selectRange } from "../../common/parameters/range.js";
import { parsePlacement } from "../../common/parameters/resolve.js";
import { parseSkillLevel, type SelectedSkill } from "../../common/parameters/skill.js";
import { resolveTalents, type Talent } from "../../common/parameters/talent.js";
import { selectTrust } from "../../common/parameters/trust.js";
import type { Owner } from "../../common/summon-owner.js";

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

export function baseToken(tokenId: string, owner: Owner, parameters: TokenParameters) {
    const { attributes } = parameters;

    return {
        id: tokenId,
        tacticianOwner: owner.reference,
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
        deployable: { placement: parameters.position, retreatRestrictions: [], refund: null },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
    } as const;
}
