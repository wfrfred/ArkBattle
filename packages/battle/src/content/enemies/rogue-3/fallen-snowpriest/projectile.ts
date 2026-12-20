import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain as compare } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { applyColdForAlly } from "../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import * as chain from "../../../common/chain.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { gift, recipients } from "./gift.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & Vitality;

interface Snapshot {
    readonly source: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export type Chain = Parameters["cold"] | Parameters["gift"];

export function createLauncher(config: Chain) {
    const { jumpRadius, maxTargets, jumpMultiplier } = config;
    const payload = config.type === "GIFT" ? { ...config, buff: gift(config) } : config;
    const id = payload.type === "COLD" ? "projectile_enemy_smsha" : "projectile_enemy_smsha_s";

    return tracking.standard<Unit & Host, Target, Snapshot>(
        { id, speedPerSecond: 15, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason !== "ARRIVED") {
                return battle;
            }

            const { source, snapshot } = self.state;
            const candidates =
                payload.type === "GIFT"
                    ? recipients(battle, source.get(battle) ?? snapshot.source)
                    : all(battle)
                          .filter(targeting.damage(source.get(battle) ?? snapshot.source)(battle))
                          .filter(targeting.inCategories(["DEFAULT"]))
                          .filter(targeting.inLayers(["GROUND", "AIR"]));
            const order = hatred(battle);

            function nearest(position: WorldPosition, history: readonly Ref<Target>[]) {
                return chain.selectUnvisited(
                    candidates.filter(
                        targeting.inRange(position, [
                            { type: "CIRCLE", offset: [0, 0], radius: jumpRadius },
                        ]),
                    ),
                    compare(targeting.distance(position), order),
                    history,
                );
            }

            const first = nearest(self.position, []);
            if (first === undefined) {
                return battle;
            }

            const targets = chain.path(
                first,
                (previous, history) => nearest(previous.position, history),
                maxTargets,
            );

            for (const { target, multiplier } of chain.attenuate(targets, jumpMultiplier)) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = projectileEvent.impact(battle, self, target, target.get(battle)!.position);
                const caster = source.get(battle);
                const power =
                    caster?.lifecycle === "ACTIVE" ? resolveAttack(battle, caster) : snapshot.power;
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: caster?.lifecycle === "ACTIVE" ? source : null,
                        killer: source,
                        target,
                        applyWay: "RANGED",
                        attackHit: snapshot.attackHit,
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power,
                                multiplier:
                                    multiplier *
                                    (payload.type === "GIFT" ? payload.attackScale : 1),
                            },
                        },
                    }),
                ).state;

                if (
                    (payload.type === "COLD" && snapshot.attackHit !== "HIT") ||
                    !canReceiveHp(battle, target)
                ) {
                    continue;
                }

                battle =
                    payload.type === "COLD"
                        ? applyColdForAlly(battle, target, source, payload.coldTicks)
                        : install(battle, target, payload.buff, {
                              source,
                              scopes: [],
                              expiration: duration(payload.durationTicks),
                              enabled: true,
                              resistable: false,
                              durable: false,
                          }).state;
            }

            return battle;
        },
    );
}
