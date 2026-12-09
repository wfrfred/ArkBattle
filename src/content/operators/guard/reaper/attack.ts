import type { State as BattleState } from "../../../../core/battle/index.js";
import { blockedUnits } from "../../../../core/battle/blocking/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { turn } from "../../../../core/unit/capability/facing/index.js";
import {
    roundHit,
    createPrepared,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function targets(battle: BattleState, source: Operator) {
    const eligible = targeting.damage(source)(battle);

    return blockedUnits(battle, ref(source))
        .filter(eligible)
        .concat(() =>
            sort(
                all(battle)
                    .filter(eligible)
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(
                        targeting.inRange(
                            source.position,
                            fromTiles(source.range.tiles, source.occupancy.direction),
                        ),
                    ),
                hatred(battle),
            ),
        )
        .distinct(ref)
        .map(ref)
        .toArray();
}

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function behavior<H extends Operator>(timing: ScaledAttackTiming, scale = 1) {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    timing,
                    targets: targets(battle, host.get(battle)!),
                    data: {},
                },
            };
        },
        onStart(battle, host) {
            const source = host.get(battle)!;

            return turn(battle, host, source.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT");
        },
        onRelease(battle, host, self, action) {
            const [first, ...others] = targets(battle, host.get(battle)!);
            if (first === undefined) {
                if (self.state.clock.nextTrigger === 1) {
                    battle = actions.clearCooldown(battle, action);
                }

                return actions.cancel(battle, ref(self), "NO_TARGET");
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...self.state.round, targets: [first, ...others] },
            });
        },
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = damage.createRequest({
                    attackHit: roundHit(self.state.round),
                    source: host,
                    target,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, source), multiplier: scale },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            return battle;
        },
    } satisfies Pick<
        PreparedAttackDefinition<object, object, H>,
        "prepare" | "onStart" | "onRelease" | "output"
    >;
}

export function createAttack<H extends Operator>(id: string, timing: ScaledAttackTiming) {
    return createPrepared<object, object, H>({ ...slot, id, ...behavior<H>(timing) });
}
