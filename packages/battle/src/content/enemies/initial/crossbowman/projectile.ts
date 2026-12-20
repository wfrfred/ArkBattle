import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";

interface ArrowState extends tracking.FlightState {
    readonly source: Ref<units.Unit & Offense> | null;
    readonly target: Ref<units.Unit & Vitality>;
    readonly cachedAtk: number;
    readonly attackHit: AttackHit;
    readonly speedPerTick: number;
}

const lifetimeTicks = secondsToTicks(5);

export const arrowApplyWay = "RANGED";

export function createArrow(): projectiles.Definition<ArrowState> {
    return {
        id: "main-mode-crossbow-arrow",
        target: tracking.target,
        onTick(battle, self) {
            const reference = projectiles.ref(self);
            const moved = tracking.advance(battle, self, self.state.speedPerTick, 1, lifetimeTicks);
            battle = projectiles.update(battle, reference, {
                position: moved.position,
                state: {
                    ...self.state,
                    elapsedTicks: moved.elapsedTicks,
                    destination: moved.destination,
                },
            });

            return moved.reason === null
                ? battle
                : projectiles.remove(battle, reference, moved.reason);
        },
        onEnd(battle, self, reason) {
            if (reason === "ELIMINATED" || !canReceiveHp(battle, self.state.target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, self.state.target);
            const { source: sourceRef, target, cachedAtk } = self.state;
            const attacker = sourceRef?.get(battle);
            const request = damage.createRequest({
                source: attacker === undefined ? null : sourceRef,
                killer: sourceRef,
                attackHit: self.state.attackHit,
                target,
                applyWay: arrowApplyWay,
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: attacker === undefined ? cachedAtk : resolveAttack(battle, attacker),
                    },
                },
            });

            return damage.deal(battle, request).state;
        },
    };
}
