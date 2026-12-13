import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref } from "../../../../../../core/common/ref.js";
import { resolveRange, type Range } from "../../../../../../core/unit/capability/range/index.js";
import { all } from "../../../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../../../common/actions/attack.js";
import { cannonShot, snapshot, type Launcher } from "../projectile.js";

export function createNormal() {
    return create<Launcher & Range>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 119,
            triggers: [{ type: "RELEASE", offsetTicks: 1 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(source.position, resolveRange(source)));

            return {
                state: battle,
                value: topK(candidates, 1, targeting.distance(source.position)).map(ref),
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;

            return cannonShot(
                battle,
                host,
                round.targets[0],
                snapshot(battle, source, source, roundHit(round)),
            ).state;
        },
    });
}
