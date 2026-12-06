import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import {
    hasVitality,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack } from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { targets } from "../targeting.js";
import type { Ethan } from "./unit.js";

export type Attachment = (
    battle: BattleState,
    source: Ethan,
    target: Ref<Unit & Vitality>,
) => BattleState;

export function createNormal(attachments: readonly Attachment[]) {
    return createAttack<Ethan>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            triggers: [{ type: "RELEASE", offsetTicks: 19 }],
            durationTicks: 105,
            minScale: 0,
            maxScale: 1,
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: targets(battle, self),
            };
        },
        output(battle, host, self) {
            const identity = ref(self);

            for (const target of self.state.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const unit = target.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || !hasVitality(unit) || !isAlive(unit)) {
                    continue;
                }
                // The poison and bind attachments only update the target's Effect and movement facts.
                for (const attach of attachments) {
                    battle = attach(battle, source, ref(unit));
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
