import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref as executionRef } from "../../../../core/unit/capability/action/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { resolveCapacity } from "../../../../core/unit/capability/blocking/blocker/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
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
        source.range.tiles,
        Math.max(1, resolveCapacity(source.definition.blocker, source.blocker)),
        compare,
    );
}

export function createAttack(timing: ScaledAttackTiming) {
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
        output(battle, host, self) {
            const execution = executionRef(self);

            for (const target of self.state.round.targets) {
                const attacker = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    attacker?.lifecycle !== "ACTIVE"
                ) {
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
                        attack: { power: resolveAttack(battle, attacker) },
                    },
                });
                battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
            }

            return battle;
        },
    });
}
