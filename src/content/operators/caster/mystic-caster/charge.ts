import type { State as BattleState } from "../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { createRelease, type SingleAttackTiming } from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";

export interface Charge {
    readonly energy: number;
}

export function chargeAction<H extends Operator & actions.ActionCapability>(
    id: string,
    maxEnergy: number,
    hasTarget: (battle: BattleState, host: H) => boolean,
    chargeTiming: (host: H) => SingleAttackTiming,
) {
    return createRelease<Charge, object, H>({
        id,
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { energy: 0 } }),
        prepare(battle, host, action) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value:
                    action.state.energy >= maxEnergy || hasTarget(battle, unit)
                        ? null
                        : { timing: chargeTiming(unit), data: {} },
            };
        },
        output(battle, _host, _self, action) {
            const { energy } = action.get(battle)!.state;

            return actions.setState(battle, action, { energy: energy + 1 });
        },
    });
}
