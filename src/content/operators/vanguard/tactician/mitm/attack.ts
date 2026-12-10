import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import type { Mitm } from "./unit.js";

function targets(battle: BattleState, host: Mitm) {
    return topK(
        all(battle)
            .filter(targeting.damage(host)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    host.position,
                    fromTiles(host.range.tiles, host.occupancy.direction),
                ),
            ),
        1,
        hatred(battle),
    ).map(ref);
}

export function createRangedAttack(id: string, release: number) {
    const launch = singleTarget.create<
        Mitm,
        { readonly power: number; readonly attackHit: AttackHit }
    >(
        {
            id: "mitm/projectile",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, host, target, snapshot) => {
            const owner = host.get(battle);
            const request = damage.createRequest({
                attackHit: snapshot.attackHit,
                source: owner === undefined ? null : host,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: owner === undefined ? snapshot.power : resolveAttack(battle, owner),
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );

    return createAttack<Mitm>({
        id,
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: release }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({ state: battle, value: targets(battle, host.get(battle)!) }),
        onStart: faceTarget,
        output: (battle, host, execution) =>
            launch(battle, host, execution.state.round.targets[0], {
                attackHit: roundHit(execution.state.round),
                power: resolveAttack(battle, host.get(battle)!),
            }),
    });
}

export function createNormal() {
    return createRangedAttack("normal-attack", 11);
}
