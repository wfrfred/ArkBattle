import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../core/battle/resource/hp/healing/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";

import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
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

export type Healed = (battle: BattleState, target: Ref<Unit & Vitality>) => BattleState;

export function restore(
    id: string,
    speed: number,
    timing: ScaledAttackTiming,
    scale: number,
    onHealed?: Healed,
) {
    const launch = singleTarget.create<Operator, { readonly power: number }>(
        { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const source = host.get(battle);
            const request = {
                source: source === undefined ? null : host,
                target,
                parameters: {
                    power: source === undefined ? snapshot.power : resolveAttack(battle, source),
                    multiplier: scale,
                },
            };
            const result = healing.applyHealing(
                request,
                healing.calculateHealing(battle, request, null),
                null,
            );

            return result.value.type === "APPLIED" && onHealed !== undefined
                ? onHealed(result.state, target)
                : result.state;
        },
    );

    return attack<Operator>({
        id: "normal-heal",
        normalAttack: true,
        hitType: null,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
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
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
            }),
    });
}

export function select(normal: { readonly id: string }, restore: { readonly id: string }) {
    return (state: BattleState, self: Unit & SkillCapability) => ({
        state,
        value: self.skill.activation === null ? [normal.id] : [restore.id],
    });
}
