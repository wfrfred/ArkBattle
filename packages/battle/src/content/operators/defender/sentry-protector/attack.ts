import type { State as BattleState } from "../../../../core/battle/index.js";
import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Operator } from "../../common/unit.js";
import { targets } from "./targeting.js";

export interface Shot {
    readonly power: number;
    readonly attackHit: AttackHit;
}

export function impact(
    battle: BattleState,
    host: Ref<Operator>,
    target: Ref<Unit & Vitality>,
    snapshot: Shot,
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const source = host.get(battle);
    const request = damage.createRequest({
        source: source === undefined ? null : host,
        killer: host,
        attackHit: snapshot.attackHit,
        target,
        applyWay: "RANGED",
        parameters: {
            type: "PHYSICAL",
            attack: {
                power: source === undefined ? snapshot.power : resolveAttack(battle, source),
            },
        },
    });

    return damage.deal(battle, request).state;
}

export function createShot(projectile: singleTarget.Parameters) {
    return singleTarget.create<Operator, Shot>(projectile, impact);
}

export function createNormal(
    launch: ReturnType<typeof createShot>,
    timing: SingleScaledAttackTiming,
) {
    return create<Operator>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing,
        select: (battle, host) => ({ state: battle, value: targets(battle, host.get(battle)!, 1) }),
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            }),
    });
}
