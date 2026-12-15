import { ref } from "../../../../../core/common/ref.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { melee } from "../../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import { heal, lowestHp, wounded } from "../healing.js";
import { sleepingFirst, strike, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Blemishine } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, mercy: boolean) {
    const select = mercy
        ? (battle: BattleState, source: Blemishine) => sleepingFirst(battle, source, false)
        : (battle: BattleState, source: Blemishine) =>
              melee(battle, source, resolveRange(source), 1);
    const hit = mercy ? strike : strikeTargets;
    const behavior: replacement.ReplacementBehavior<object, object, Blemishine> = {
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                timing,
                targets: select(battle, host.get(battle)!),
                data: {},
            },
        }),
        onStart: faceTarget,
        output: (battle, host, self) => hit(battle, host, self, 1),
    };

    return replacement.create<object, object, Blemishine>({
        ...normalMeleeSlot,
        skill,
        normal: behavior,
        enhanced: {
            ...behavior,
            hasTarget: (battle, source) => select(battle, source).length > 0,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self) {
                const targets = lowestHp(
                    battle,
                    wounded(battle, host.get(battle)!, skill.range),
                    1,
                );
                battle = heal(battle, host, self, targets, skill.healScale);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? hit(battle, host, self, skill.attackScale)
                    : battle;
            },
        },
    });
}
