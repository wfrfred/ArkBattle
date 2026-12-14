import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget, roundHit } from "../../common/actions/attack.js";
import { selectBlocker, selectGroundTarget } from "../common/targeting.js";
import { launch } from "./projectile.js";

export function createNormal(rangeRadius: number) {
    return createAttack<Sided & Offense & Blockable>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 35,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const self = host.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value:
                    self.blockable.relation === null
                        ? selectGroundTarget(battle, self, rangeRadius)
                        : selectBlocker(battle, self),
            };
        },
        output(battle, host, self) {
            const source = host.get(battle);
            if (source === undefined) {
                return battle;
            }

            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, source),
                attackHit: roundHit(round),
            });
        },
    });
}
