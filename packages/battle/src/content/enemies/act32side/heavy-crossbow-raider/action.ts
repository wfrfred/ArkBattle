import { ref } from "../../../../core/unit/index.js";
import { duration, install } from "../../../../core/effect/index.js";
import { silenceableAction, stun } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { aim, hit, launch, type Aim } from "../../mechanics/cross-shot.js";
import { createInvisibility } from "../../mechanics/invisibility.js";
import type { Parameters } from "./parameters.js";

export const invisibility = createInvisibility(secondsToTicks(3));

export function createShot({ cooldownTicks, scale, stunTicks }: Parameters) {
    return silenceableAction(
        createPrepared<object, Aim, Host>({
            id: "cross-attack",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare: aim("ARTS", {
                type: "FIXED",
                durationTicks: 75,
                triggers: [{ type: "RELEASE", offsetTicks: 42 }],
            }),
            onStart(battle, host, self) {
                return invisibility.reveal(faceTarget(battle, host, self), host);
            },
            output: launch("projectile_enemy_msnip", (battle, self, target) => {
                battle = install(battle, target, stun, {
                    source: ref(self.state.launcher),
                    scopes: [],
                    expiration: duration(stunTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;

                return hit(battle, self, target, "ARTS", scale);
            }),
            onEnd(battle, host, _self, action) {
                battle = resetCooldown(battle, action);

                return invisibility.reveal(battle, host);
            },
        }),
        "BLOCK_START",
    );
}
