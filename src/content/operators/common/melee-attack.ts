import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../core/unit/capability/offense/index.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { ATTACK_BEHAVIOR } from "../../../core/effects/abnormal/index.js";
import { ref as executionRef } from "../../../core/unit/capability/action/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { ref, type Unit } from "../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../common/actions/timing.js";
import type { Operator } from "./unit.js";

export function createMeleeAttack(
    timing: AttackSpeedTiming,
    select: (battle: BattleState, source: Operator) => readonly Ref<Unit>[],
) {
    return createAttack<Operator>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle);

            return { state: battle, value: source === undefined ? [] : select(battle, source) };
        },
        output(battle, host, self) {
            const execution = executionRef(self);

            for (const target of self.state.targets) {
                const attacker = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    attacker?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const receiver = target.get(battle);
                if (receiver === undefined || !living(receiver)) {
                    continue;
                }

                const request = createRequest({
                    source: host,
                    target: ref(receiver),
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
