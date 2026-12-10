import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { turn } from "../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    validateTiming,
    type AttackDefinition,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

type Target = Unit & Vitality;

export type Attachment<H extends Operator = Operator, E extends object = object> = (
    battle: BattleState,
    source: H,
    target: Ref<Target>,
    data: E,
) => BattleState;

interface PreparedAttack<P extends object, E extends object, H extends Operator> extends Pick<
    PreparedAttackDefinition<P, E, H>,
    "id" | "initialize" | "afterOutput"
> {
    readonly timing: SingleScaledAttackTiming;
    readonly prepareData: (battle: BattleState, state: P) => E | null;
    readonly attachments: readonly Attachment<H, E>[];
}

function targets(battle: BattleState, source: Operator) {
    return sort(
        all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    source.position,
                    fromTiles(source.range.tiles, source.occupancy.direction),
                ),
            ),
        hatred(battle),
    ).map(ref);
}

export function createAttack<H extends Operator = Operator>(
    id: string,
    timing: SingleScaledAttackTiming,
    attachments: readonly Attachment<H>[],
    afterOutput?: AttackDefinition<H>["afterOutput"],
) {
    return createPreparedAttack<object, object, H>({
        id,
        timing,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepareData: () => ({}),
        attachments,
        ...(afterOutput === undefined ? {} : { afterOutput }),
    });
}

export function createPreparedAttack<P extends object, E extends object, H extends Operator>({
    id,
    timing,
    initialize,
    prepareData,
    attachments,
    afterOutput,
}: PreparedAttack<P, E, H>) {
    validateTiming(timing);

    return createPrepared<P, E, H>({
        id,
        initialize,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        ...(afterOutput === undefined ? {} : { afterOutput }),
        prepare(battle, host, self) {
            const data = prepareData(battle, self.state);

            return {
                state: battle,
                value:
                    data === null
                        ? null
                        : {
                              timing,
                              data,
                              hitType: "PHYSICAL",
                              targets: targets(battle, host.get(battle)!),
                          },
            };
        },
        onStart(battle, host) {
            const source = host.get(battle)!;

            return turn(battle, host, source.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT");
        },
        onRelease(battle, host, self, action) {
            const identity = ref(self);
            const [first, ...others] = targets(battle, host.get(battle)!);
            if (first === undefined) {
                return actions.cancel(actions.clearCooldown(battle, action), identity, "NO_TARGET");
            }

            return actions.setExecutionState(battle, identity, {
                ...self.state,
                round: { ...self.state.round, targets: [first, ...others] },
            });
        },
        output(battle, host, self) {
            const identity = ref(self);

            round: for (const target of self.state.round.targets) {
                let source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                for (const attach of attachments) {
                    battle = attach(battle, source, target, self.state.round.data);
                    source = host.get(battle);

                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        identity.get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break round;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue round;
                    }
                }

                const request = damage.createRequest({
                    attackHit: roundHit(self.state.round),
                    source: host,
                    target,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, source) },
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
    });
}
