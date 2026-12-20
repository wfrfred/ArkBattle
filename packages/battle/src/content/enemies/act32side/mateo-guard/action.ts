import * as targeting from "../../../../core/battle/targeting/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { aim, hit, launch, type Aim } from "../../mechanics/cross-shot.js";
import type { Parameters } from "./parameters.js";

export function createShot({ cooldownTicks, radius, scale }: Parameters) {
    return silenceableAction(
        createPrepared<object, Aim, Host>({
            id: "cross-bomb",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare: aim("PHYSICAL", {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 91,
                minScale: 0.1,
                maxScale: 1,
                triggers: [
                    { type: "RELEASE", offsetTicks: 56 },
                    { type: "OUTPUT", offsetTicks: 61 },
                ],
            }),
            onStart: faceTarget,
            output: launch("projectile_enemy_bdguad", (battle, self) => {
                const { launcher } = self.state;
                const targets = all(battle)
                    .filter(
                        targeting.damage(
                            ref(launcher).get(battle) ?? launcher,
                            (rule) => rule === camouflageRestriction,
                        )(battle),
                    )
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(
                        targeting.inRange(self.position, [
                            { type: "CIRCLE", offset: [0, 0], radius },
                        ]),
                    )
                    .map(ref)
                    .toArray();

                for (const target of targets) {
                    battle = hit(battle, self, target, "PHYSICAL", scale);
                }

                return battle;
            }),
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
