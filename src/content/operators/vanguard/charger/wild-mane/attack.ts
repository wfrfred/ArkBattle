import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { WildMane } from "./unit.js";

export function select(battle: BattleState, host: Ref<WildMane>) {
    const source = host.get(battle)!;

    return {
        state: battle,
        value: selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    };
}

export function createNormal() {
    return createAttack<WildMane>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 9 }],
            minScale: 0.1,
            maxScale: 2,
        },
        onStart: faceTarget,
        select,
        output: (battle, host, self) =>
            normalAttack(battle, {
                source: host,
                target: self.state.targets[0],
                applyWay: "MELEE",
                type: "PHYSICAL",
            }).state,
    });
}
