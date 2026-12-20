import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { hatred, retainPrimary } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { fireball } from "./projectile.js";

type Targets = readonly Ref<Unit & Vitality>[];

export function createRanged({ rangeRadius: radius, burn }: Parameters) {
    const launch = fireball(burn);

    return createPrepared<object, Targets, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const owner = host.get(battle)!;
            const candidates = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(owner.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
                );
            const selected: Targets = topK(candidates, 4, hatred(battle)).map(ref);
            const input =
                owner.blockable.relation === null ? selected[0] : selectBlocker(battle, owner)[0];
            if (input === undefined) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: [input],
                    data: retainPrimary(battle, selected, input),
                    hitType: "ARTS",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 42,
                        triggers: [{ type: "RELEASE", offsetTicks: 32 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.data) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, {
                    power: resolveAttack(battle, source),
                    attackHit: roundHit(round),
                });
            }

            return battle;
        },
    });
}
