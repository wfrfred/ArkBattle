import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { topK } from "../../../../core/common/collection/order.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { neuralShot } from "./projectile.js";

export function createNormal({ rangeRadius, epDamageRatio }: Parameters) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 55,
            triggers: [{ type: "RELEASE", offsetTicks: 25 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const self = host.get(battle)!;
            if (self.blockable.relation !== null) {
                return { state: battle, value: selectBlocker(battle, self) };
            }

            const candidates = all(battle)
                .filter(targeting.damage(self)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: rangeRadius },
                    ]),
                );
            const priority = hatred(battle);

            function highland(unit: Unit) {
                return Number(
                    get(battle.battlefield.map, World.toTile(unit.position))?.state.elevation ===
                        "HIGHLAND",
                );
            }

            return {
                state: battle,
                value: topK(
                    candidates,
                    1,
                    (a, b) => highland(b) - highland(a) || priority(a, b),
                ).map(ref),
            };
        },
        output: neuralShot(epDamageRatio),
    });
}
