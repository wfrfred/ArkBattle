import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";

import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import { createTrackingHeal, type Healed } from "../../common/healing.js";
import type { Operator } from "../../common/unit.js";

export function normal(id: string, speed: number, timing: ScaledAttackTiming) {
    const launch = singleTarget.create<
        Operator,
        { readonly power: number; readonly attackHit: AttackHit }
    >(
        { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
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
                                ? snapshot.power
                                : resolveAttack(battle, attacker),
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );

    return attack<Operator>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        select: (battle, host) => {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: topK(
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
                    1,
                    hatred(battle),
                ).map(ref),
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            }),
    });
}

export function restore(
    id: string,
    speed: number,
    timing: SingleScaledAttackTiming,
    scale: number,
    onHealed?: Healed,
) {
    return createTrackingHeal<Operator>({
        timing,
        projectile: { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        multiplier: scale,
        ...(onHealed === undefined ? {} : { onHealed }),
        select: (battle, host) => {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: topK(
                    all(battle)
                        .filter(targeting.healing(self)(battle))
                        .filter(targeting.inCategories(["DEFAULT"]))
                        .filter(hasLayer)
                        .filter(
                            targeting.inRange(
                                self.position,
                                fromTiles(self.range.tiles, self.occupancy.direction),
                            ),
                        ),
                    1,
                    chain(targeting.hpRatio, hatred(battle)),
                ).map(ref),
            };
        },
    });
}

export function select(normal: { readonly id: string }, restore: { readonly id: string }) {
    return (state: BattleState, self: Unit & SkillCapability) => ({
        state,
        value: self.skill.activation === null ? [normal.id] : [restore.id],
    });
}
