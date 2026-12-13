import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    ref,
    type ActionCapability,
    type Execution,
} from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";

export function timing(releaseTick: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 38,
        triggers: [{ type: "RELEASE", offsetTicks: releaseTick }],
        minScale: 0.1,
        maxScale: 1,
    };
}

export const normalTiming = timing(15);

export function trueDamage(
    battle: BattleState,
    host: Ref<Unit & ActionCapability & Offense>,
    self: Execution,
    targets: readonly Ref<Unit & Vitality>[],
    multiplier: number,
) {
    for (const target of targets) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source: host,
                target,
                attackHit: null,
                applyWay: "MELEE",
                parameters: {
                    type: "TRUE",
                    attack: { power: resolveAttack(battle, source), multiplier },
                },
            }),
        ).state;
    }

    return battle;
}
