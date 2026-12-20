import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction, stun } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Parameters } from "./parameters.js";
import type { LostColossus } from "./unit.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function throwCandidates(battle: BattleState, source: LostColossus, radius: number) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .filter(
            (target) =>
                !effects
                    .forHost(battle, ref(target))
                    .some(
                        (effect) =>
                            effect.lifecycle !== "ENDING" && effect.definition.id === stun.id,
                    ),
        );
}

export function createThrow({ rangeRadius, attackScale, stunTicks, cooldownTicks }: Parameters) {
    const launch = singleTarget.create<LostColossus, Shot>(
        {
            id: "projectile_enemy_rockman",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            const power =
                source?.lifecycle === "ACTIVE" ? resolveAttack(battle, source) : shot.power;
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: source?.lifecycle === "ACTIVE" ? host : null,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "PHYSICAL", attack: { power, multiplier: attackScale } },
                }),
            ).state;

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return effects.install(battle, target, stun, {
                source: host,
                scopes: [],
                expiration: effects.duration(stunTicks),
                enabled: true,
                resistable: true,
                durable: false,
            }).state;
        },
    );

    return silenceableAction(
        create<LostColossus>({
            id: "StunAttack",
            normalAttack: false,
            applyWay: "RANGED",
            hitType: "PHYSICAL",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            timing: {
                type: "FIXED",
                durationTicks: 70,
                triggers: [{ type: "RELEASE", offsetTicks: 32 }],
            },
            select(battle, host) {
                const source = host.get(battle)!;
                const candidates = throwCandidates(battle, source, rangeRadius);

                return {
                    state: battle,
                    value: topK(candidates, 1, targeting.distance(source.position)).map(ref),
                };
            },
            onStart: faceTarget,
            output(battle, host, self) {
                const { round } = self.state;

                return launch(battle, host, round.targets[0], {
                    power: resolveAttack(battle, host.get(battle)!),
                    attackHit: roundHit(round),
                });
            },
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
