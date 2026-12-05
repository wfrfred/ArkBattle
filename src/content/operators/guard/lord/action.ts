import type { State as BattleState } from "../../../../core/battle/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { normalDamage, projectileAttack } from "../../../common/output.js";
import { hatred, rangeDamageCandidates } from "../../../common/targeting.js";
import { blockedMeleeCandidates } from "../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

function rangedCandidates(battle: BattleState, unit: Operator) {
    const direction = unit.occupancy.direction;

    return rangeDamageCandidates(battle, unit, {
        origin: unit.position,
        range: direction === null ? [] : fromTiles(unit.range.tiles, direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export function hasTarget(battle: BattleState, unit: Operator): boolean {
    return (
        blockedMeleeCandidates(battle, unit).some(() => true) ||
        rangedCandidates(battle, unit).some(() => true)
    );
}

export function selectTargets(battle: BattleState, unit: Operator, count: number) {
    const blocked = blockedMeleeCandidates(battle, unit).take(count).toArray();
    if (blocked.length === count) {
        return blocked.map(ref);
    }

    const selected = new Set<Ref<Unit>>(blocked.map(ref));

    return [
        ...blocked.map(ref),
        ...topK(
            rangedCandidates(battle, unit).filter((candidate) => !selected.has(ref(candidate))),
            count - blocked.length,
            hatred(battle),
        ).map(ref),
    ];
}

export interface Hit {
    readonly way: "MELEE" | "RANGED";
    readonly type: "PHYSICAL" | "ARTS";
    readonly power: number;
    readonly scale: number;
}

export function impact(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    hit: Hit,
) {
    if (hit.way === "RANGED") {
        return projectileAttack(battle, {
            source: host,
            target,
            type: hit.type,
            cachedAttack: hit.power,
            multiplier: hit.scale,
        }).state;
    }

    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return normalDamage(battle, {
        source: host,
        killer: host,
        target,
        type: hit.type,
        applyWay: hit.way,
        power: resolveAttack(battle, source),
        multiplier: hit.scale,
    }).state;
}
