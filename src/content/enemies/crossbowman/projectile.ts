import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as projectiles from "../../../core/projectile/index.js";
import type { Projectile as ProjectileInstance } from "../../../core/projectile/index.js";
import { secondsToTicks } from "../../../core/tick.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import * as units from "../../../core/unit/index.js";
import * as tracking from "../../common/projectiles/tracking.js";
import * as hits from "../../common/projectiles/hit.js";

interface ArrowState extends tracking.State, hits.State {
    readonly source: Ref<units.Unit & Offense> | null;
    readonly target: hits.State["target"];
    readonly cachedAtk: number;
    readonly speedPerTick: number;
    readonly elapsedTicks: number;
    readonly launchedAtTick: number;
}

const lifetimeTicks = secondsToTicks(5);

export const arrowApplyWay = "RANGED";

export function createArrow(): projectiles.Definition<ArrowState> {
    const hit = (battle: BattleState, self: ProjectileInstance<ArrowState>): BattleState =>
        hits.traceTargetOnce(battle, self, (state, current, target) => {
            const sourceRef = current.state.source;
            const attacker = sourceRef?.get(state);

            const request = damage.createRequest({
                source: attacker === undefined ? null : sourceRef,
                killer: sourceRef,
                target: units.ref(target),
                applyWay: arrowApplyWay,
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power:
                            attacker === undefined
                                ? current.state.cachedAtk
                                : resolveAttack(state, attacker),
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(state, request, null), null)
                .state;
        });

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

            if (!moved.reached) {
                return battle;
            }

            battle = hit(battle, reference.get(battle)!);

            return reference.get(battle)?.lifecycle === "ACTIVE"
                ? projectiles.remove(battle, reference, "ARRIVED")
                : battle;
        },
        onEnd: (battle, self, reason) => (reason === "ELIMINATED" ? battle : hit(battle, self)),
    };
}
