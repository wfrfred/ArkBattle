import { ATTACK_BEHAVIOR } from "../../../core/effects/abnormal/index.js";
import { ref } from "../../../core/unit/capability/action/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { Unit } from "../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../common/actions/timing.js";
import { normalAttack } from "../../common/output.js";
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
            const execution = ref(self);

            for (const target of self.state.targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = normalAttack(battle, {
                    source: host,
                    target,
                    applyWay: "MELEE",
                    type: "PHYSICAL",
                }).state;
            }

            return battle;
        },
    });
}
