import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { faceTarget, type AttackTiming } from "../../../../common/actions/attack.js";
import { meleeOutput } from "../../../../common/actions/melee.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot, withFollowUp } from "../../../common/attack.js";
import { normalTiming, select, strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Pallas } from "./unit.js";

const single = select(1);

function prepare(battle: BattleState, host: Ref<Pallas>, timing: AttackTiming) {
    const targets = single(battle, host);

    return {
        state: targets.state,
        value: { hitType: "PHYSICAL" as const, targets: targets.value, timing, data: {} },
    };
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Pallas>({
        ...normalMeleeSlot,
        skill,
        normal: {
            prepare: (battle, host) => prepare(battle, host, normalTiming),
            onStart: faceTarget,
            output: meleeOutput("PHYSICAL"),
        },
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare(battle, host) {
                const timing = withFollowUp(
                    { ...normalTiming, maxScale: null },
                    actions.resolveAttackPeriod(host.get(battle)!),
                    "OUTPUT",
                    secondsToTicks(0.1),
                );

                return prepare(battle, host, timing);
            },
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output: strike(skill.scale),
        },
    });
}
