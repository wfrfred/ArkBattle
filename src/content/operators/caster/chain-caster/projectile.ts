import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { chain as compare, topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { sluggish } from "../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { EndReason, Projectile } from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import * as chain from "../../../common/actions/chain.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export interface Chain {
    readonly maxTargets: number;
    readonly jumpMultiplier: number;
    readonly sluggishTicks: number;
}

type Target = Unit & Vitality;

interface Snapshot {
    readonly selectionSource: Unit & Sided;
    readonly attack: number;
    readonly attackHit: AttackHit;
}

export type ShotRef = Ref<Projectile>;

const jumpRadius = 1.7;

export function candidates(battle: BattleState, source: Unit & Sided) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

function jumpRange(position: WorldPosition) {
    return targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: jumpRadius }]);
}

function select(
    battle: BattleState,
    source: Unit & Sided,
    position: WorldPosition,
    maxTargets: number,
) {
    const eligible = candidates(battle, source);
    const order = (origin: WorldPosition) => compare(targeting.distance(origin), hatred(battle));
    const [primary] = topK(eligible.filter(jumpRange(position)), 1, order(position));
    if (primary === undefined) {
        return [];
    }

    return chain.select(primary, {
        maxTargets,
        candidates: (previous) => eligible.filter(jumpRange(previous.position)),
        compare: (previous) => order(previous.position),
    });
}

function hit(chainConfig: Chain, attackScale: number) {
    return (
        battle: BattleState,
        self: tracking.Shot<Operator, Target, Snapshot>,
        reason: EndReason,
    ) => {
        const { source, target, snapshot } = self.state;
        if (reason !== "ARRIVED" && reason !== "EXPIRED" && reason !== "EXPLICIT") {
            return battle;
        }

        const targets =
            reason === "ARRIVED"
                ? select(
                      battle,
                      source.get(battle) ?? snapshot.selectionSource,
                      self.position,
                      chainConfig.maxTargets,
                  )
                : [{ target, free: false }];

        return chain.execute<Target>(
            battle,
            targets,
            chainConfig.jumpMultiplier,
            (battle, receiver, multiplier) => {
                if (!canReceiveHp(battle, receiver)) {
                    return battle;
                }

                battle = install(battle, receiver, sluggish, {
                    source: source.get(battle) === undefined ? null : source,
                    enabled: true,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: duration(chainConfig.sluggishTicks),
                }).state;

                if (!canReceiveHp(battle, receiver)) {
                    return battle;
                }

                const attacker = source.get(battle);
                const request = damage.createRequest({
                    attackHit: snapshot.attackHit,
                    source: attacker === undefined ? null : source,
                    target: receiver,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power:
                                attacker === undefined
                                    ? snapshot.attack
                                    : resolveAttack(battle, attacker),
                            multiplier: attackScale * multiplier,
                        },
                    },
                });

                return damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            },
        );
    };
}

export function launcher(id: string, chainConfig: Chain, attackScale: number) {
    const launch = tracking.standard<Operator, Target, Snapshot>(
        { id, speedPerSecond: 8, lifetimeTicks: secondsToTicks(10) },
        hit(chainConfig, attackScale),
    );

    return (
        battle: BattleState,
        host: Ref<Operator>,
        target: Ref<Target>,
        attackHit: AttackHit,
    ): Result<ShotRef | null> => {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
            return { state: battle, value: null };
        }

        return launch(battle, host, target, {
            selectionSource: source,
            attackHit,
            attack: resolveAttack(battle, source),
        });
    };
}
