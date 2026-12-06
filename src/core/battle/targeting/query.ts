import type { Unit } from "../../unit/unit.js";
import {
    areHostile,
    hasClassification,
    type Classification,
} from "../../unit/capability/classification/index.js";
import { hasHitbox } from "../../unit/capability/hitbox/capability.js";
import * as presence from "../../unit/capability/presence/capability.js";
import {
    allowsRestrictions,
    type Category,
    type Restriction,
    type Targetable,
} from "../../unit/capability/targetable/capability.js";
import { hasVitality, type Vitality } from "../../unit/capability/vitality/capability.js";
import { isAlive, hpRatio } from "../../unit/capability/vitality/query.js";
import { hasElemental, type Elemental } from "../../unit/capability/elemental/capability.js";
import {
    available,
    isRecovering,
    resolveDamageRatio,
} from "../../unit/capability/elemental/query.js";
import { healFree } from "../../effects/protection.js";
import { overlaps } from "../../geometry/intersection.js";
import { World, type TilePosition, type WorldPosition } from "../../geometry/coordinate.js";
import type { Direction } from "../../geometry/direction.js";
import { containsTile, type Range } from "../../geometry/range.js";
import type { State as BattleState } from "../state.js";
import { ref } from "../../common/ref.js";
import { forHost } from "../../effect/index.js";

export function inCategories(
    categories: readonly Category[],
): (target: Unit & Targetable) => boolean {
    return (target) => categories.includes(target.targetable.category);
}

export function damage(
    source: Unit & Classification,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit & Targetable>(target: U) => target is U & Vitality & Classification {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit & Targetable>(target: U): target is U & Vitality & Classification =>
            target.lifecycle === "ACTIVE" &&
            presence.isPresent(target) &&
            hasVitality(target) &&
            isAlive(target) &&
            hasClassification(target) &&
            areHostile(source, target) &&
            allows(target);
    };
}

export function healing(
    source: Unit & Classification,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit & Targetable>(target: U) => target is U & Vitality & Classification {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit & Targetable>(target: U): target is U & Vitality & Classification =>
            target.lifecycle === "ACTIVE" &&
            presence.isPresent(target) &&
            hasVitality(target) &&
            isAlive(target) &&
            hasClassification(target) &&
            source.definition.classification.side === target.definition.classification.side &&
            hpRatio(target) < 1 &&
            !forHost(battle, ref(target)).some(
                (effect) => effect.definition === healFree && effect.lifecycle === "ACTIVE",
            ) &&
            allows(target);
    };
}

export function elementDamage(
    source: Unit & Classification,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit & Targetable>(target: U) => target is U & Elemental & Classification {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit & Targetable>(target: U): target is U & Elemental & Classification =>
            presence.isPresent(target) &&
            hasElemental(target) &&
            available(target) &&
            !isRecovering(target) &&
            hasClassification(target) &&
            target.definition.classification.side !== "NEUTRAL" &&
            areHostile(source, target) &&
            allows(target);
    };
}

export function elementHealing(
    source: Unit & Classification,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit & Targetable>(target: U) => target is U & Elemental & Classification {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit & Targetable>(target: U): target is U & Elemental & Classification =>
            presence.isPresent(target) &&
            hasElemental(target) &&
            available(target) &&
            !isRecovering(target) &&
            hasClassification(target) &&
            source.definition.classification.side === target.definition.classification.side &&
            resolveDamageRatio(battle, target) > 0 &&
            allows(target);
    };
}

export function inRange(origin: WorldPosition, range: Range): (target: Unit) => boolean {
    return (target) =>
        hasHitbox(target) &&
        overlaps(range, origin, target.definition.hitbox.shape, target.position);
}

export function inTiles(
    origin: TilePosition,
    offsets: readonly TilePosition[],
    direction: Direction,
): (target: Unit) => boolean {
    const contains = containsTile(origin, offsets, direction);

    return (target) => contains(World.toTile(target.position));
}
