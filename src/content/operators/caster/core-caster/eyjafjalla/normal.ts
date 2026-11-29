import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../../attack.js";
import type { Parameters } from "./parameters.js";
import { releaseNormal } from "./projectile.js";
import type { Eyjafjalla } from "./unit.js";

export const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    releaseTicks: 20,
    minScale: 0.1,
    maxScale: 1,
};

export function selectNormalTargets(
    battle: BattleState,
    self: Eyjafjalla,
    range: Parameters["range"],
) {
    return topK(candidates(battle, self, range), 1, hatred(battle)).map(ref);
}

export function create(parameters: Parameters) {
    return createAttack<Eyjafjalla>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: normalTiming,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle);

            return {
                state: battle,
                value:
                    source === undefined
                        ? []
                        : selectNormalTargets(battle, source, parameters.range),
            };
        },
        output: (battle, host, self) =>
            releaseNormal(battle, host, self.state.targets[0], parameters),
    });
}
