import { silenceableAction } from "../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../core/unit/capability/action/index.js";
import { createPrepared, faceTarget } from "../../common/actions/attack.js";
import type { Host } from "../common/attack.js";
import { aim, hit, launch, type Aim } from "../common/cross-shot.js";
import type { Parameters } from "./parameters.js";

export function createShot({ cooldownTicks }: Parameters) {
    return silenceableAction(
        createPrepared<object, Aim, Host>({
            id: "cross-attack",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare: aim("PHYSICAL", {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 47,
                minScale: 0.1,
                maxScale: 1,
                triggers: [
                    { type: "RELEASE", offsetTicks: 31 },
                    { type: "OUTPUT", offsetTicks: 34 },
                    { type: "OUTPUT", offsetTicks: 37 },
                ],
            }),
            onStart: faceTarget,
            output: launch("projectile_enemy_gunsho", (battle, self, target) =>
                hit(battle, self, target, "PHYSICAL", 1),
            ),
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
