import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import {
    ref,
    type ActionCapability,
    type Execution,
} from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
    type State as AttackState,
} from "../../../common/actions/attack.js";
import { reportAttackImpact } from "../../../common/actions/event.js";
import type { ReplacementBehavior } from "../../../common/actions/replacement.js";
import { melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function dealArts(
    battle: BattleState,
    host: Ref<Operator & ActionCapability>,
    self: Execution<AttackState>,
    targets: readonly Ref<Unit & Vitality>[],
    multiplier: number,
): BattleState {
    const execution = ref(self);

    for (const target of targets) {
        const attacker = host.get(battle);
        if (execution.get(battle)?.lifecycle !== "ACTIVE" || attacker?.lifecycle !== "ACTIVE") {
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
                type: "ARTS",
                attack: { power: resolveAttack(battle, attacker), multiplier },
            },
        });
        battle = reportAttackImpact(battle, execution, target);
        battle = damage.deal(battle, request).state;
    }

    return battle;
}

export function artsOutput<E extends object>(
    battle: BattleState,
    host: Ref<Operator & ActionCapability>,
    self: Execution<AttackState<E>>,
): BattleState {
    return dealArts(battle, host, self, self.state.round.targets, 1);
}

export function prepareStrike(battle: BattleState, self: Operator, timing: ScaledAttackTiming) {
    return {
        state: battle,
        value: {
            hitType: "ARTS" as const,
            timing,
            data: {},
            targets: melee(battle, self, resolveRange(self), 1),
        },
    };
}

export function normalBehavior(timing: ScaledAttackTiming) {
    return {
        prepare: (battle, host) => prepareStrike(battle, host.get(battle)!, timing),
        onStart: faceTarget,
        output: artsOutput,
    } satisfies ReplacementBehavior<object, object, Operator>;
}

export function createAttack(
    id: string,
    timing: ScaledAttackTiming,
    count: (unit: Operator) => number = () => 1,
) {
    return attack<Operator>({
        id,
        hitType: "ARTS",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: melee(battle, source, resolveRange(source), count(source)),
            };
        },
        output: artsOutput,
    });
}
