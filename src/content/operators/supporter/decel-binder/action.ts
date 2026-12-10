import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { sluggish } from "../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";

import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Operator } from "../../common/unit.js";
import { hatred } from "../../../common/targeting.js";

export function slow(
    battle: BattleState,
    source: Ref<Unit> | null,
    target: Ref<Unit>,
    durationTicks: number,
) {
    return install(battle, target, sluggish, {
        source,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: duration(durationTicks),
        enabled: true,
    }).state;
}

export function createProjectile(id: string, durationTicks: number) {
    return singleTarget.create<Operator, { attack: number; readonly attackHit: AttackHit }>(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            battle = slow(
                battle,
                host.get(battle) === undefined ? null : host,
                target,
                durationTicks,
            );

            const attacker = host.get(battle);
            const source = attacker === undefined ? null : host;

            const request = damage.createRequest({
                attackHit: snapshot.attackHit,
                source,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power:
                            attacker === undefined
                                ? snapshot.attack
                                : resolveAttack(battle, attacker),
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );
}

export function selectTargets(battle: BattleState, self: Operator, maxTargets: number) {
    return topK(
        all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    self.position,
                    fromTiles(self.range.tiles, self.occupancy.direction),
                ),
            ),
        maxTargets,
        hatred(battle),
    ).map(ref);
}

export function createNormal(id: string, timing: ScaledAttackTiming, durationTicks: number) {
    const launch = createProjectile(id, durationTicks);

    return attack<Operator>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, 1),
        }),
        onStart: faceTarget,
        output: (battle, host, shot) =>
            launch(battle, host, shot.state.round.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(shot.state.round),
            }),
    });
}
