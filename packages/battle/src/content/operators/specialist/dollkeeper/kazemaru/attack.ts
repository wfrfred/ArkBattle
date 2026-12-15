import { topK } from "../../../../../core/common/collection/order.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type AttackDefinition,
    type AttackRound,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { hatred, melee } from "../../../../common/targeting.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";

import { phase } from "../trait.js";

type AttackHost = Unit & Sided & Occupancy & Blocker & Range & Offense;

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    durationTicks: 39,
    minScale: 0.1,
    maxScale: null,
};

export function meleeTargets(battle: BattleState, unit: AttackHost) {
    return melee(battle, unit, resolveRange(unit), 1);
}

function dollTargets(battle: BattleState, unit: AttackHost) {
    const candidates = all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(unit.position, resolveRange(unit)));

    return topK(candidates, 1, hatred(battle)).map(ref);
}

export function prepareStrike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    round: AttackRound<object>,
    scale: number,
) {
    const target = round.targets[0];
    if (!canReceiveHp(battle, target)) {
        return null;
    }

    const source = host.get(battle)!;
    const request = damage.createRequest({
        source: host,
        target,
        attackHit: roundHit(round),
        applyWay: "MELEE",
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, source), multiplier: scale },
        },
    });

    return damage.output(damage.formula(battle, request, request.source));
}

export const normalOutput: AttackDefinition<AttackHost>["output"] = (battle, host, self) => {
    const prepared = prepareStrike(battle, host, self.state.round, 1);

    return prepared === null ? battle : damage.apply(prepared).state;
};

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
            value: meleeTargets(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        output: normalOutput,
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
            value: phase(battle, host) === "DOLL" ? dollTargets(battle, host.get(battle)!) : [],
        }),
        onStart: faceTarget,
        output: normalOutput,
    });
}
