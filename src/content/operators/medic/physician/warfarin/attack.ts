import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import {
    canReceiveHp,
    hpRatio,
    resolveMaxHp,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, slot, targets } from "../../direct-healing.js";
import type { Parameters } from "./parameters.js";
import type { Warfarin } from "./unit.js";

export const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

const normal = behavior<Warfarin>(timing, 1, 1);

export function createNormal() {
    return createPrepared<object, object, Warfarin>({ ...slot, ...normal });
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Warfarin>({
        ...slot,
        skill,
        normal,
        enhanced: {
            ...normal,
            hasTarget: (battle, source) =>
                targets(battle, source, 1).some((target) => hpRatio(target.get(battle)!) <= 0.5),
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self) {
                const target = self.state.round.targets[0];
                if (!canReceiveHp(battle, target)) {
                    return battle;
                }

                const unit = target.get(battle)!;
                const power = resolveMaxHp(unit.definition.vitality, unit.vitality) * skill.ratio;
                battle = healing.heal(battle, {
                    source: host,
                    target,
                    parameters: { power, multiplier: 1 },
                }).state;

                return normal.output(battle, host, self);
            },
        },
    });
}
