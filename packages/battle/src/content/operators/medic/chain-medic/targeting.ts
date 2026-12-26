import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { forHost } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../core/unit/capability/targetable/capability.js";
import { hpRatio, living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export type Target = Unit & Vitality;

type Source = Unit & Sided;

export const latest = (left: Unit, right: Unit) => right.ref.id - left.ref.id;

export const priority = chain(targeting.hpRatio, latest);

export function isHealFree(battle: BattleState, target: Ref<Unit>) {
    return forHost(battle, target).some(
        (effect) => effect.definition === healFree && effect.lifecycle === "ACTIVE",
    );
}

export type HealFreeException = (source: Source, target: Target, battle: BattleState) => boolean;

export function recipients(battle: BattleState, source: Source, exception?: HealFreeException) {
    const allows = allowsRestrictions(battle, source);

    return all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(hasSide)
        .filter(hasTargetable)
        .filter(
            (target) =>
                target.side.value === source.side.value &&
                allows(target) &&
                (!isHealFree(battle, ref(target)) || exception?.(source, target, battle) === true),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

function inRange(source: Operator) {
    return targeting.inRange(source.position, resolveRange(source));
}

export function normalTargets(
    battle: BattleState,
    source: Operator,
    exception?: HealFreeException,
) {
    return topK(
        recipients(battle, source, exception)
            .filter((target) => hpRatio(target) < 1)
            .filter(targeting.inLayers(["GROUND"]))
            .filter(inRange(source)),
        1,
        chain(targeting.hpRatio, hatred(battle)),
    ).map(ref);
}
