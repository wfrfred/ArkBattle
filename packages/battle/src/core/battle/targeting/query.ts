import type { Unit } from "../../unit/unit.js";
import { areHostile, hasSide, type Sided } from "../../unit/capability/classification/index.js";
import { hasHitbox } from "../../unit/capability/hitbox/capability.js";
import {
    hasLayer,
    resolveType,
    type Layer,
    type Type as LayerType,
} from "../../unit/capability/layer/index.js";
import * as presence from "../../unit/capability/presence/capability.js";
import {
    allowsRestrictions,
    hasTargetable,
    type Category,
    type Restriction,
    type Targetable,
} from "../../unit/capability/targetable/capability.js";
import type { Vitality } from "../../unit/capability/vitality/capability.js";
import { living, hpRatio } from "../../unit/capability/vitality/query.js";
import { hasElemental, type Elemental } from "../../unit/capability/elemental/capability.js";
import {
    available,
    isRecovering,
    resolveDamageRatio,
} from "../../unit/capability/elemental/query.js";
import { healFree } from "../../effects/protection/status.js";
import { overlapsConvex } from "../../geometry/convex.js";
import { overlaps } from "../../geometry/intersection.js";
import type { WorldPosition } from "../../geometry/coordinate.js";
import type { Range } from "../../geometry/range.js";
import type { State as BattleState } from "../state.js";
import { ref } from "../../common/ref.js";
import { forHost } from "../../effect/index.js";

export function inCategories(
    categories: readonly Category[],
): <U extends Unit>(target: U) => target is U & Targetable {
    return <U extends Unit>(target: U): target is U & Targetable =>
        hasTargetable(target) && categories.includes(target.targetable.category);
}

export function inLayers(
    layers: readonly LayerType[],
): <U extends Unit>(target: U) => target is U & Layer {
    return <U extends Unit>(target: U): target is U & Layer =>
        hasLayer(target) && layers.includes(resolveType(target));
}

export function damage(
    source: Unit & Sided,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit>(target: U) => target is U & Targetable & Vitality & Sided {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit>(target: U): target is U & Targetable & Vitality & Sided =>
            hasTargetable(target) &&
            living(target) &&
            presence.isPresent(target) &&
            hasSide(target) &&
            areHostile(source, target) &&
            allows(target);
    };
}

export function healing(
    source: Unit & Sided,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit>(target: U) => target is U & Targetable & Vitality & Sided {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit>(target: U): target is U & Targetable & Vitality & Sided =>
            hasTargetable(target) &&
            living(target) &&
            presence.isPresent(target) &&
            hasSide(target) &&
            source.side.value === target.side.value &&
            hpRatio(target) < 1 &&
            !forHost(battle, ref(target)).some(
                (effect) => effect.definition === healFree && effect.lifecycle === "ACTIVE",
            ) &&
            allows(target);
    };
}

export function elementDamage(
    source: Unit & Sided,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit>(target: U) => target is U & Targetable & Elemental & Sided {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit>(target: U): target is U & Targetable & Elemental & Sided =>
            hasTargetable(target) &&
            presence.isPresent(target) &&
            hasElemental(target) &&
            available(target) &&
            !isRecovering(target) &&
            hasSide(target) &&
            target.side.value !== "NEUTRAL" &&
            areHostile(source, target) &&
            allows(target);
    };
}

export function elementHealing(
    source: Unit & Sided,
    ignore?: (restriction: Restriction) => boolean,
): (
    battle: BattleState,
) => <U extends Unit>(target: U) => target is U & Targetable & Elemental & Sided {
    return (battle) => {
        const allows = allowsRestrictions(battle, source, ignore);

        return <U extends Unit>(target: U): target is U & Targetable & Elemental & Sided =>
            hasTargetable(target) &&
            presence.isPresent(target) &&
            hasElemental(target) &&
            available(target) &&
            !isRecovering(target) &&
            hasSide(target) &&
            source.side.value === target.side.value &&
            resolveDamageRatio(battle, target) > 0 &&
            allows(target);
    };
}

export function inRange(origin: WorldPosition, range: Range): (target: Unit) => boolean {
    return (target) =>
        hasHitbox(target) &&
        overlaps(range, origin, target.definition.hitbox.shape, target.position);
}

export function inConvexRegion(boundary: readonly WorldPosition[]): (target: Unit) => boolean {
    return (target) =>
        hasHitbox(target) &&
        overlapsConvex(boundary, target.definition.hitbox.shape, target.position);
}
