import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { Projectile } from "../../../../core/projectile/index.js";
import { setExecutionState } from "../../../../core/unit/capability/action/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { hatred, retainPrimary } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { launch } from "./projectile.js";

export function createNormal({ rangeRadius }: Parameters) {
    const select = selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]);

    return createPrepared<object, { readonly shots: readonly Ref<Projectile>[] }, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const selected = select(battle, host);

            return {
                state: selected.state,
                value: {
                    targets: selected.value,
                    data: { shots: [] },
                    hitType: "ARTS",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 49,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: 30 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: rangeRadius },
                    ]),
                );
            const targets = retainPrimary(
                battle,
                topK(candidates, 2, hatred(battle)).map(ref),
                round.targets[0],
            );
            const shots: Ref<Projectile>[] = [];

            for (const target of targets) {
                const shot = launch(battle, source, target, roundHit(round));
                shots.push(shot.value);
                battle = shot.state;
            }

            return setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...round, data: { shots } },
            });
        },
        canFinish: (battle, _host, self) =>
            self.state.round.data.shots.every((shot) => shot.get(battle) === undefined),
    });
}
