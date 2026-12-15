import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack } from "../../../../common/actions/attack.js";
import { strike, timing } from "../attack.js";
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
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: timing(105, 19),
        select(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: targets(battle, self),
            };
        },
        output(battle, host, self) {
            const identity = ref(self);

            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }
                // The poison and bind attachments only update the target's Effect and movement facts.
                for (const attach of attachments) {
                    battle = attach(battle, source, target);
                }

                battle = strike(battle, host, self, target, 1);
            }

            return battle;
        },
    });
}
