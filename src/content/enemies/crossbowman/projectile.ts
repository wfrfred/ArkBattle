import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as projectiles from "../../../core/projectile/index.js";
import { secondsToTicks } from "../../../core/tick.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import * as units from "../../../core/unit/index.js";
import * as tracking from "../../common/projectiles/tracking.js";

interface ArrowState extends tracking.State {
    readonly source: Ref<units.Unit & Offense> | null;
    readonly target: Ref<units.Unit & Vitality>;
    readonly cachedAtk: number;
    readonly speedPerTick: number;
    readonly elapsedTicks: number;
    readonly launchedAtTick: number;
}

const lifetimeTicks = secondsToTicks(5);

export const arrowApplyWay = "RANGED";

export function createArrow(): projectiles.Definition<ArrowState> {
    return {
        id: "main-mode-crossbow-arrow",
        onTick(battle, self) {
            const reference = projectiles.ref(self);
            const elapsedTicks = self.state.elapsedTicks + 1;
            if (elapsedTicks >= lifetimeTicks) {
                battle = projectiles.update(battle, reference, {
                    state: { ...self.state, elapsedTicks },
                });

                return projectiles.remove(battle, reference, "EXPIRED");
            }

            const moved = tracking.move(battle, self, self.state.speedPerTick, 1);
            battle = projectiles.update(battle, reference, {
                position: moved.position,
                state: { ...self.state, elapsedTicks, destination: moved.destination },
            });

            return moved.reached ? projectiles.remove(battle, reference, "ARRIVED") : battle;
        },
        onEnd(battle, self, reason) {
            if (reason === "ELIMINATED" || !canReceiveHp(battle, self.state.target)) {
                return battle;
            }

            const { source: sourceRef, target, cachedAtk } = self.state;
            const attacker = sourceRef?.get(battle);
            const request = damage.createRequest({
                source: attacker === undefined ? null : sourceRef,
                killer: sourceRef,
                target,
                applyWay: arrowApplyWay,
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: attacker === undefined ? cachedAtk : resolveAttack(battle, attacker),
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    };
}
