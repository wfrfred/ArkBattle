import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack } from "../../../../common/actions/attack.js";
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
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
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

            for (const target of self.state.round.targets) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    identity.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const unit = target.get(battle);
                if (unit === undefined || !living(unit)) {
                    continue;
                }
                // The poison and bind attachments only update the target's Effect and movement facts.
                for (const attach of attachments) {
                    battle = attach(battle, source, ref(unit));
                }

                const receiver = target.get(battle);
                const attacker = host.get(battle);
                if (receiver === undefined || !living(receiver) || attacker === undefined) {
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
