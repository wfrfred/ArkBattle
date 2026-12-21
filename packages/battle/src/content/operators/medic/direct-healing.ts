import type { State as BattleState } from "../../../core/battle/index.js";
import * as healing from "../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { resolveRange } from "../../../core/unit/capability/range/index.js";
import type { ActionCapability, Execution } from "../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import { all } from "../../../core/unit/index.js";
import {
    faceTarget,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
    type State,
} from "../../common/actions/attack.js";
import { reportHealingImpact } from "../../common/actions/event.js";
import { hatred } from "../../common/targeting.js";
import type { Operator } from "../common/unit.js";

export const slot = {
    id: "normal-heal",
    normalAttack: true,
    applyWay: "NONE",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
} as const;

export function targets(battle: BattleState, source: Operator, limit: number) {
    return topK(
        all(battle)
            .filter(targeting.healing(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(source.position, resolveRange(source))),
        limit,
        chain(targeting.hpRatio, hatred(battle)),
    ).map(ref);
}

function heal<E extends object>(
    battle: BattleState,
    host: Ref<Operator & ActionCapability>,
    execution: Execution<State<E>>,
    scale: number,
) {
    for (const target of execution.state.round.targets) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || ref(execution).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const request = {
            source: host,
            target,
            parameters: { power: resolveAttack(battle, source), multiplier: scale },
        };
        battle = reportHealingImpact(battle, ref(execution), target);
        battle = healing.heal(battle, request).state;
    }

    return battle;
}

export function selection<H extends Operator & ActionCapability>(
    timing: SingleScaledAttackTiming,
    limit: number,
) {
    return {
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: null,
                targets: targets(battle, host.get(battle)!, limit),
                timing,
                data: {},
            },
        }),
        onStart: faceTarget,
    } satisfies Pick<PreparedAttackDefinition<object, object, H>, "prepare" | "onStart">;
}

export function behavior<H extends Operator & ActionCapability>(
    timing: SingleScaledAttackTiming,
    scale: number,
    limit: number,
) {
    return {
        ...selection<H>(timing, limit),
        output: (battle, host, execution) => heal(battle, host, execution, scale),
    } satisfies Pick<PreparedAttackDefinition<object, object, H>, "prepare" | "onStart" | "output">;
}
