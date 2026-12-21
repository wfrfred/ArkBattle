import * as lifePoints from "../../../../core/battle/life-points.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, remove } from "../../../../core/unit/index.js";
import { create, createRelease, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { reportStart } from "../../../common/actions/timed.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Alistair } from "./unit.js";

export function createNormal(radius: number) {
    return create<Alistair>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 80,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 38 }],
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND", "AIR"]),
        }),
        onStart: faceTarget,
        output: trackingOutput(
            {
                id: "projectile_enemy_vtlionk",
                speedPerSecond: 10,
                lifetimeTicks: secondsToTicks(10),
            },
            "PHYSICAL",
        ),
    });
}

export function createSuicide({ cooldownTicks, multiplier, delta }: Parameters["suicide"]) {
    return silenceableAction(
        createRelease<object, object, Alistair>({
            id: "Suicide",
            normalAttack: false,
            applyWay: "MELEE",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (state) => ({ state, value: {} }),
            prepare: (state) => ({
                state,
                value: {
                    hitType: "ARTS",
                    data: {},
                    timing: {
                        type: "FIXED",
                        durationTicks: 170,
                        triggers: [{ type: "RELEASE", offsetTicks: 129 }],
                    },
                },
            }),
            onStart: reportStart,
            output(battle, host, self) {
                const targets = all(battle)
                    .filter(targeting.damage(host.get(battle)!)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .map(ref)
                    .toArray();

                for (const target of targets) {
                    if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = damage.deal(
                        battle,
                        damage.createRequest({
                            source: host,
                            target,
                            attackHit: roundHit(self.state.round),
                            applyWay: "MELEE",
                            parameters: {
                                type: "ARTS",
                                attack: {
                                    power: resolveAttack(battle, host.get(battle)!),
                                    multiplier,
                                },
                            },
                        }),
                    ).state;
                }

                return battle;
            },
            onEnd(battle, host, _self, action, result) {
                if (result.type !== "FINISHED") {
                    return resetCooldown(battle, action);
                }

                return remove(lifePoints.modify(battle, delta), host, {
                    reason: "DEATH",
                    killer: host,
                });
            },
        }),
        "BLOCK_START",
    );
}
