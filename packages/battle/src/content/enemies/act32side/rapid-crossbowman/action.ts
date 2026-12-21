import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { aim, hit, launch, type Aim } from "../../mechanics/cross-shot.js";
import { scheduleNextShot } from "../../mechanics/multi-ranged-attack.js";
import type { Parameters } from "./parameters.js";

const animation = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 47,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 31 }],
} as const;

const additionalShots = 2;
const intervalTicks = 0.1 * TICKS_PER_SECOND;
const fire = launch("projectile_enemy_gunsho", (battle, self, target) =>
    hit(battle, self, target, "PHYSICAL", 1),
);

export function createShot({ cooldownTicks }: Parameters) {
    return silenceableAction(
        createPrepared<object, Aim, Host>({
            id: "cross-attack",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare: aim("PHYSICAL", animation),
            onStart: faceTarget,
            output(battle, host, self, action, index) {
                battle = fire(battle, host, self, action, index);

                return index === additionalShots
                    ? battle
                    : scheduleNextShot(battle, self, intervalTicks);
            },
            onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
