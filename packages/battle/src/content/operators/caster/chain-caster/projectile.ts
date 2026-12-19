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
import * as chain from "../../../common/chain.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export interface Chain {
    readonly maxTargets: number;
    readonly jumpMultiplier: number;
    readonly sluggishTicks: number;
}

export type Target = Unit & Vitality;

export interface ChainProjectile {
    readonly projectileId: string;
    readonly chain: Chain;
    readonly attackScale: number;
    readonly attachments: readonly Attachment[];
    readonly speedPerSecond: number;
    readonly hitOnStop: boolean;
}

export type Attachment = (
    battle: BattleState,
    source: Ref<Operator> | null,
    target: Ref<Target>,
) => BattleState;

export function slow(ticks: number): Attachment {
    return (battle, source, target) =>
        install(battle, target, sluggish, {
            source,
            enabled: true,
            scopes: [],
            resistable: false,
            durable: false,
            expiration: duration(ticks),
        }).state;
}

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

export function path(
    battle: BattleState,
    source: Unit & Sided,
    primary: Target,
    maxTargets: number,
) {
    const eligible = candidates(battle, source);
    const order = (origin: WorldPosition) => compare(targeting.distance(origin), hatred(battle));

    return chain.path(
        primary,
        (previous, history) =>
            chain.selectUnvisited(
                eligible.filter(jumpRange(previous.position)),
                order(previous.position),
                history,
            ),
        maxTargets,
    );
}

function hit({ chain: chainConfig, attackScale, attachments, hitOnStop }: ChainProjectile) {
    return (
        battle: BattleState,
        self: tracking.Shot<Operator, Target, Snapshot>,
        reason: EndReason,
    ) => {
        const { source, target, snapshot } = self.state;
        let targets: readonly Ref<Target>[];
        if (reason === "ARRIVED") {
            const selector = source.get(battle) ?? snapshot.selectionSource;
            const [primary] = topK(
                candidates(battle, selector).filter(jumpRange(self.position)),
                1,
                compare(targeting.distance(self.position), hatred(battle)),
            );
            if (primary === undefined) {
                return battle;
            }

            targets = path(battle, selector, primary, chainConfig.maxTargets);
        } else if (hitOnStop && (reason === "EXPIRED" || reason === "EXPLICIT")) {
            targets = [target];
        } else {
            return battle;
        }

        for (const { target: receiver, multiplier } of chain.attenuate(
            targets,
            chainConfig.jumpMultiplier,
        )) {
            if (!canReceiveHp(battle, receiver)) {
                continue;
            }

            battle = projectileEvent.impact(battle, self, receiver, receiver.get(battle)!.position);

            for (const attach of attachments) {
                if (!canReceiveHp(battle, receiver)) {
                    break;
                }

                battle = attach(battle, source.get(battle) === undefined ? null : source, receiver);
            }

            if (!canReceiveHp(battle, receiver)) {
                continue;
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

            battle = damage.deal(battle, request).state;
        }

        return battle;
    };
}

export function launcher(config: ChainProjectile) {
    const launch = tracking.standard<Operator, Target, Snapshot>(
        {
            id: config.projectileId,
            speedPerSecond: config.speedPerSecond,
            lifetimeTicks: secondsToTicks(10),
        },
        hit(config),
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
