import type { State as BattleState, Result } from "../../../../core/battle/index.js";
import * as healing from "../../../../core/battle/resource/hp/healing/index.js";
import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { topK } from "../../../../core/common/collection/order.js";
import { by } from "../../../../core/common/predicate.js";
import type { Ref } from "../../../../core/common/ref.js";
import {
    World,
    type TilePosition,
    type WorldPosition,
} from "../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../core/geometry/range.js";
import type { Projectile } from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import * as chain from "../../../common/chain.js";
import * as projectileEvents from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Operator } from "../../common/unit.js";
import {
    isHealFree,
    priority,
    recipients,
    type HealFreeException,
    type Target,
} from "./targeting.js";

export interface Chain {
    readonly maxTargets: number;
    readonly jumpMultiplier: number;
    readonly freeTarget: {
        readonly matches: (source: Unit & Sided, target: Target, battle: BattleState) => boolean;
        readonly exemptionsAfter: number;
    } | null;
    readonly healFreeException?: HealFreeException;
    readonly recipientMultiplier?: (source: Ref<Operator>, target: Ref<Target>) => number;
}

export type Attachment = (
    battle: BattleState,
    source: Ref<Operator> | null,
    target: Ref<Target>,
    attack: number,
    selectionSource: Unit & Sided,
) => BattleState;

interface Snapshot {
    readonly selectionSource: Unit & Sided;
    readonly attack: number;
}

const adjacentTiles: readonly TilePosition[] = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
];

const rootTile = (unit: Unit) => World.toTile(unit.position);

function plan(battle: BattleState, source: Unit & Sided, position: WorldPosition, config: Chain) {
    const { maxTargets, jumpMultiplier, freeTarget } = config;
    const eligible = recipients(battle, source, config.healFreeException);
    const [primary] = topK(
        eligible.filter(by(rootTile, containsTile(World.toTile(position), [[0, 0]], "RIGHT"))),
        1,
        priority,
    );
    if (primary === undefined) {
        return [];
    }

    const next: chain.NextTarget<Target> = (previous, history) =>
        chain.selectUnvisited(
            eligible.filter(by(rootTile, containsTile(rootTile(previous), adjacentTiles, "RIGHT"))),
            priority,
            history,
        );
    if (freeTarget === null) {
        return chain.attenuate(chain.path(primary, next, maxTargets), jumpMultiplier);
    }

    assertNonnegativeSafeInteger(maxTargets, "chain maxTargets");
    const targets: Ref<Target>[] = [];
    const freeTargets = new Set<Ref<Target>>();
    let paid = 0;
    let current: Target | undefined = primary;

    while (current !== undefined && paid < maxTargets) {
        const target = ref(current);
        targets.push(target);

        if (freeTarget.matches(source, current, battle)) {
            freeTargets.add(target);
        } else {
            paid++;
        }
        if (paid === maxTargets) {
            break;
        }

        current = next(current, targets);
    }

    return chain.attenuate(targets, jumpMultiplier, (target) =>
        freeTargets.has(target) ? freeTarget.exemptionsAfter : 0,
    );
}

function resolve(
    battle: BattleState,
    source: Ref<Operator>,
    snapshot: Snapshot,
    position: WorldPosition,
    config: Chain,
    healingScale: number,
    attach: Attachment,
    fallback: Ref<Target> | null,
    shot?: Projectile,
) {
    const segments =
        fallback === null
            ? plan(battle, source.get(battle) ?? snapshot.selectionSource, position, config)
            : chain.attenuate([fallback], config.jumpMultiplier);

    for (const { target: receiver, multiplier } of segments) {
        if (!canReceiveHp(battle, receiver)) {
            continue;
        }

        if (shot) {
            battle = projectileEvents.impact(
                battle,
                shot,
                receiver,
                receiver.get(battle)!.position,
            );
        }

        const current = source.get(battle);
        const attacker = current === undefined ? null : source;
        const attack = current === undefined ? snapshot.attack : resolveAttack(battle, current);
        if (
            !isHealFree(battle, receiver) ||
            config.healFreeException?.(
                current ?? snapshot.selectionSource,
                receiver.get(battle)!,
                battle,
            )
        ) {
            battle = attach(battle, attacker, receiver, attack, snapshot.selectionSource);
        }

        if (!canReceiveHp(battle, receiver)) {
            continue;
        }

        const request = {
            source: source.get(battle) === undefined ? null : source,
            target: receiver,
            parameters: {
                power: attack,
                multiplier:
                    healingScale *
                    multiplier *
                    (config.recipientMultiplier?.(source, receiver) ?? 1),
            },
        };

        battle = healing.heal(battle, request).state;
    }

    return battle;
}

export function arrive(
    battle: BattleState,
    source: Ref<Operator>,
    position: WorldPosition,
    config: Chain,
    healingScale: number,
    attach: Attachment,
) {
    const unit = source.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return resolve(
        battle,
        source,
        { selectionSource: unit, attack: resolveAttack(battle, unit) },
        position,
        config,
        healingScale,
        attach,
        null,
    );
}

export function launcher(id: string, config: Chain, healingScale: number, attach: Attachment) {
    const launch = tracking.standard<Operator, Target, Snapshot>(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason !== "ARRIVED" && reason !== "EXPIRED" && reason !== "EXPLICIT") {
                return battle;
            }

            const { source, target, snapshot } = self.state;

            return resolve(
                battle,
                source,
                snapshot,
                self.position,
                config,
                healingScale,
                attach,
                reason === "ARRIVED" ? null : target,
                self,
            );
        },
    );

    return (
        battle: BattleState,
        source: Ref<Operator>,
        target: Ref<Target>,
    ): Result<Ref<Projectile> | null> => {
        const unit = source.get(battle);
        if (unit?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
            return { state: battle, value: null };
        }

        return launch(battle, source, target, {
            selectionSource: unit,
            attack: resolveAttack(battle, unit),
        });
    };
}
