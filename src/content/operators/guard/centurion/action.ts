import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import {
    ref as executionRef,
    type Execution,
} from "../../../../core/unit/capability/action/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { Unit } from "../../../../core/unit/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { resolveCapacity } from "../../../../core/unit/capability/blocking/blocker/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
    type State,
} from "../../../common/actions/attack.js";
import { hatred, melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function selectTargets(
    battle: BattleState,
    source: Operator,
    compare: ReturnType<typeof hatred> = (left, right) => left.ref.id - right.ref.id,
) {
    return melee(
        battle,
        source,
        resolveRange(source),
        Math.max(1, resolveCapacity(source.definition.blocker, source.blocker)),
        compare,
    );
}

export function strikeTargets(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    self: Execution<State>,
    scale: number,
): BattleState {
    const execution = executionRef(self);

    for (const target of self.state.round.targets) {
        const attacker = host.get(battle);
        if (execution.get(battle)?.lifecycle !== "ACTIVE" || attacker?.lifecycle !== "ACTIVE") {
            break;
        }

        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const request = createRequest({
            attackHit: roundHit(self.state.round),
            source: host,
            target,
            applyWay: "MELEE",
            parameters: {
                type: "PHYSICAL",
                attack: { power: resolveAttack(battle, attacker), multiplier: scale },
            },
        });
        battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
    }

    return battle;
}

export function createNormal(timing: ScaledAttackTiming) {
    return attack<Operator>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: selectTargets(battle, source),
            };
        },
        output: (battle, host, self) => strikeTargets(battle, host, self, 1),
    });
}
