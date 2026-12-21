import type { State as BattleState } from "../../../../core/battle/index.js";
import { createRequest, deal } from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { Execution } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    type SingleScaledAttackTiming,
    type State,
} from "../../../common/actions/attack.js";
import { reportAttackImpact } from "../../../common/actions/event.js";

export function timing(durationTicks: number, offsetTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        triggers: [{ type: "RELEASE", offsetTicks }],
        durationTicks,
        minScale: 0.1,
        maxScale: 1,
    };
}

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    self: Execution<State>,
    target: Ref<Unit & Vitality>,
    scale: number,
) {
    const source = host.get(battle);
    if (
        source?.lifecycle !== "ACTIVE" ||
        ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
        !canReceiveHp(battle, target)
    ) {
        return battle;
    }

    const request = createRequest({
        attackHit: roundHit(self.state.round),
        source: host,
        target,
        applyWay: "MELEE",
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, source), multiplier: scale },
        },
    });

    battle = reportAttackImpact(battle, ref(self), target);

    return deal(battle, request).state;
}
