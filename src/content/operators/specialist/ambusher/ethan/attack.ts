import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { roundHit, create as createAttack } from "../../../../common/actions/attack.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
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
        timing: {
            type: "SCALED",
            beginTicks: 0,
            triggers: [{ type: "RELEASE", offsetTicks: 19 }],
            durationTicks: 105,
            minScale: 0.1,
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

                const attacker = host.get(battle);
                if (!canReceiveHp(battle, target) || attacker === undefined) {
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
