import { ref } from "../../../../core/common/ref.js";
import { setExecutionState } from "../../../../core/unit/capability/action/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

export function createNormal({ rangeRadius }: Parameters) {
    const fire = trackingOutput(
        { id: "projectile_enemy_uareap", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        "PHYSICAL",
    );

    return createAttack<Host>({
        id: "ranged",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 60,
            triggers: [{ type: "RELEASE", offsetTicks: 22 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            return {
                state: battle,
                value: selectRangedTarget(battle, host.get(battle)!, rangeRadius, ["GROUND"]),
            };
        },
        output(battle, host, self, action, index) {
            const [target] = selectRangedTarget(battle, host.get(battle)!, rangeRadius, ["GROUND"]);
            if (target === undefined) {
                return battle;
            }

            const execution = ref(self);
            battle = setExecutionState(battle, execution, {
                ...self.state,
                round: { ...self.state.round, targets: [target] },
            });

            return fire(battle, host, execution.get(battle)!, action, index);
        },
    });
}
