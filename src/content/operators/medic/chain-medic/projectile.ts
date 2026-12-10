import type { State as BattleState, Result } from "../../../../core/battle/index.js";
import * as healing from "../../../../core/battle/resource/hp/healing/index.js";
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
import type { Unit } from "../../../../core/unit/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import * as chain from "../../../common/actions/chain.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Operator } from "../../common/unit.js";
import { isHealFree, priority, recipients, type Target } from "./targeting.js";

export interface Chain {
    readonly maxTargets: number;
    readonly jumpMultiplier: number;
    readonly freeSegment?: (source: Unit & Sided, target: Target) => boolean;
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

function select(battle: BattleState, source: Unit & Sided, position: WorldPosition, config: Chain) {
    const eligible = recipients(battle, source);
    const [primary] = topK(
        eligible.filter(by(rootTile, containsTile(World.toTile(position), [[0, 0]], "RIGHT"))),
        1,
        priority,
    );
    if (primary === undefined) {
        return [];
    }

    return chain.select(primary, {
        maxTargets: config.maxTargets,
        freeSegment: (target) => config.freeSegment?.(source, target) ?? false,
        candidates: (previous) =>
            eligible.filter(by(rootTile, containsTile(rootTile(previous), adjacentTiles, "RIGHT"))),
        compare: () => priority,
    });
}

export function launcher(id: string, config: Chain, healingScale: number, attach: Attachment) {
    const launch = tracking.standard<Operator, Target, Snapshot>(
        { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason !== "ARRIVED" && reason !== "EXPIRED" && reason !== "EXPLICIT") {
                return battle;
            }

            const { source, target, snapshot } = self.state;
            const targets =
                reason === "ARRIVED"
                    ? select(
                          battle,
                          source.get(battle) ?? snapshot.selectionSource,
                          self.position,
                          config,
                      )
                    : [{ target, free: false }];

            return chain.execute<Target>(
                battle,
                targets,
                config.jumpMultiplier,
                (battle, receiver, multiplier) => {
                    if (!canReceiveHp(battle, receiver)) {
                        return battle;
                    }

                    const current = source.get(battle);
                    const attacker = current === undefined ? null : source;
                    const attack =
                        current === undefined ? snapshot.attack : resolveAttack(battle, current);
                    if (!isHealFree(battle, receiver)) {
                        battle = attach(
                            battle,
                            attacker,
                            receiver,
                            attack,
                            snapshot.selectionSource,
                        );
                    }

                    if (!canReceiveHp(battle, receiver)) {
                        return battle;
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

                    return healing.applyHealing(
                        request,
                        healing.calculateHealing(battle, request, null),
                        null,
                    ).state;
                },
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
