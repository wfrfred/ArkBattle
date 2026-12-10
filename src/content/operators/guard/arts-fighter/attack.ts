import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import {
    ref,
    type ActionCapability,
    type Execution,
} from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
    type State as AttackState,
} from "../../../common/actions/attack.js";
import { melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function artsOutput<E extends object>(
    battle: BattleState,
    host: Ref<Operator & ActionCapability>,
    self: Execution<AttackState<E>>,
): BattleState {
    const execution = ref(self);

    for (const target of self.state.round.targets) {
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
            parameters: { type: "ARTS", attack: { power: resolveAttack(battle, attacker) } },
        });
        battle = damage.applyDamage(
            request,
            damage.calculateDamage(battle, request, null),
            null,
        ).state;
    }

    return battle;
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
