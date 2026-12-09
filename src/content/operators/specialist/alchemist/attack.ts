import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all } from "../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export interface ThrowSample {
    readonly destination: WorldPosition;
}

export function targets(battle: BattleState, unit: Operator, groundOnly: boolean) {
    return topK(
        all(battle)
            .filter(targeting.damage(unit)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(groundOnly ? ["GROUND"] : ["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    unit.position,
                    fromTiles(unit.range.tiles, unit.occupancy.direction),
                ),
            ),
        1,
        hatred(battle),
    ).map(ref);
}

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" },
    applyWay: "RANGED",
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Operator>,
    "id" | "normalAttack" | "period" | "applyWay" | "initialize"
>;

export function prepare(
    battle: BattleState,
    unit: Operator,
    groundOnly: boolean,
    timing: ScaledAttackTiming,
    hitType: "PHYSICAL" | null,
) {
    const selected = targets(battle, unit, groundOnly);
    const target = selected[0]?.get(battle);

    return {
        state: battle,
        value:
            target === undefined
                ? null
                : {
                      hitType,
                      targets: selected,
                      timing,
                      data: { destination: target.position },
                  },
    };
}

type ProjectileParameters = Pick<singleTarget.Parameters, "id" | "speedPerSecond">;

export function normal<H extends Operator, E extends ThrowSample>(
    parameters: ProjectileParameters,
    timing: ScaledAttackTiming,
) {
    const launch = singleTarget.create<
        Operator,
        { readonly attack: number; readonly attackHit: AttackHit }
    >({ ...parameters, lifetimeTicks: secondsToTicks(10) }, (battle, host, target, snapshot) => {
        const unit = host.get(battle);
        const request = damage.createRequest({
            attackHit: snapshot.attackHit,
            source: unit === undefined ? null : host,
            target,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: unit === undefined ? snapshot.attack : resolveAttack(battle, unit),
                },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    });

    return {
        prepare: (battle, host) => prepare(battle, host.get(battle)!, false, timing, "PHYSICAL"),
        onStart: faceTarget,
        output(battle, host, self) {
            return launch(battle, host, self.state.round.targets[0], {
                attackHit: roundHit(self.state.round),
                attack: resolveAttack(battle, host.get(battle)!),
            });
        },
    } satisfies Pick<PreparedAttackDefinition<object, E, H>, "onStart" | "output"> &
        Pick<PreparedAttackDefinition<object, ThrowSample, H>, "prepare">;
}

export function createNormal<H extends Operator>(
    parameters: ProjectileParameters,
    timing: ScaledAttackTiming,
) {
    return createPrepared<object, ThrowSample, H>({
        ...slot,
        ...normal<H, ThrowSample>(parameters, timing),
    });
}
