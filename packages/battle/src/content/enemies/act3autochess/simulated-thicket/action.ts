import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike, type Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { marked } from "./critical-hit.js";

export function criticalTarget(battle: BattleState, self: Unit & Host) {
    const [target] = selectBlocker(battle, self);
    const blocker = target?.get(battle);
    if (!target || !blocker || marked(battle, ref(self), target)) {
        return [];
    }

    // 两个子选择器取交集，近身的其他单位不能替代阻挡者。
    return targeting.inLayers(["GROUND"])(blocker) &&
        targeting.inCategories(["DEFAULT"])(blocker) &&
        targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius: 1 }])(blocker)
        ? [target]
        : [];
}

export function createCritical() {
    const skill = createAttack<Host>({
        ...blockerStrike("Critical", "PHYSICAL", {
            durationTicks: 108,
            releaseTicks: 31,
            maxScale: null,
        }),
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        select(battle, host) {
            const self = host.get(battle);

            return { state: battle, value: self === undefined ? [] : criticalTarget(battle, self) };
        },
        output: meleeOutput("PHYSICAL"),
    });

    return silenceableAction(skill, "BLOCK_START");
}
