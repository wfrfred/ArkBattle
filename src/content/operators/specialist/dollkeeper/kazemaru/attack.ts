import { topK } from "../../../../../core/common/collection/order.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { hatred, melee } from "../../../../common/targeting.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";

import { phase } from "../trait.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";

type AttackHost = Unit & Sided & Occupancy & Blocker & Range & Offense;

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    durationTicks: 39,
    minScale: 0.1,
    maxScale: null,
};

export function targets(battle: BattleState, unit: AttackHost, air: boolean) {
    if (!air) {
        return melee(battle, unit, unit.range.tiles, 1);
    }

    const candidates = all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(unit.position, fromTiles(unit.range.tiles, unit.occupancy.direction)),
        );

    return topK(candidates, 1, hatred(battle)).map(ref);
}

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    attackHit: AttackHit,
    scale: number,
    beforeApply?: (battle: BattleState) => BattleState,
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const source = host.get(battle)!;
    const request = createRequest({
        source: host,
        target,
        attackHit,
        applyWay: "MELEE",
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, source), multiplier: scale },
        },
    });
    const calculated = calculateDamage(battle, request, null);
    const current =
        calculated.value === undefined
            ? calculated.state
            : (beforeApply?.(calculated.state) ?? calculated.state);

    return applyDamage(request, { ...calculated, state: current }, null).state;
}

export function createNormal() {
    return create<AttackHost>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        hitType: "PHYSICAL",
        select: (battle, host) => ({
            state: battle,
            value: targets(battle, host.get(battle)!, false),
        }),
        onStart: faceTarget,
        output: (battle, host, self) =>
            strike(battle, host, self.state.round.targets[0], roundHit(self.state.round), 1),
    });
}

export function createDoll() {
    return create<AttackHost>({
        id: "dollkeeper/doll-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        hitType: "PHYSICAL",
        select: (battle, host) => ({
            state: battle,
            value: phase(battle, host) === "DOLL" ? targets(battle, host.get(battle)!, true) : [],
        }),
        onStart: faceTarget,
        output: (battle, host, self) =>
            strike(battle, host, self.state.round.targets[0], roundHit(self.state.round), 1),
    });
}
