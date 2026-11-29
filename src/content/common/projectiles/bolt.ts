import type { State as BattleState } from "../../../core/battle/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import * as projectiles from "../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../core/tick.js";
import type { Classification } from "../../../core/unit/capability/classification/index.js";
import {
    hasVitality,
    isAlive,
    type Vitality,
} from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import * as hit from "./hit.js";
import * as tracking from "./tracking.js";

interface State<H extends Unit, S extends object> extends tracking.State, hit.State {
    readonly source: Ref<H>;
    readonly target: Ref<Unit & Vitality>;
    readonly snapshot: S;
    readonly elapsedTicks: number;
}

export function move<S extends tracking.State>(
    battle: BattleState,
    self: projectiles.Projectile<S>,
    speedPerTick: number,
    deltaTicks: number,
) {
    const moved = tracking.move(battle, self, speedPerTick, deltaTicks);

    return {
        ...moved,
        reached:
            moved.reached || Vec2.distanceSquared(moved.position, moved.destination) <= 0.1 ** 2,
    };
}

export function createBolt<H extends Unit & Classification, S extends object>(
    id: string,
    speed: number,
    impact: (
        battle: BattleState,
        source: Ref<H>,
        target: Ref<Unit & Vitality>,
        snapshot: S,
    ) => BattleState,
) {
    type Bolt = tracking.Definition<State<H, S>, projectiles.Slowable> & {
        readonly eliminatable: true;
    };

    const speedPerTick = perSecondToPerTick(speed);
    const lifetime = secondsToTicks(10);
    const definition: Bolt = {
        id,
        tracking: true,
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= lifetime) {
                battle = projectiles.update(battle, identity, {
                    state: { ...self.state, elapsedTicks },
                });

                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const moved = move(battle, self, speedPerTick, delta);
            battle = projectiles.update(battle, identity, {
                position: moved.position,
                state: { ...self.state, elapsedTicks, destination: moved.destination },
            });

            return moved.reached ? projectiles.remove(battle, identity, "ARRIVED") : battle;
        },
        onEnd(battle, self, reason) {
            if (reason === "ELIMINATED") {
                return battle;
            }

            return hit.traceTargetOnce(battle, self, (state, current, target) =>
                impact(state, current.state.source, ref(target), current.state.snapshot),
            );
        },
    };

    return (battle: BattleState, host: Ref<H>, targetRef: Ref<Unit>, snapshot: S): BattleState => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            target?.lifecycle !== "ACTIVE" ||
            !hasVitality(target) ||
            !isAlive(target)
        ) {
            return battle;
        }

        const initialized = projectiles.initialize<State<H, S>, projectiles.Slowable, Bolt>(
            battle,
            {
                definition,
                move: { contributions: [] },
                side: source.definition.classification.side,
                position: source.position,
                state: {
                    source: host,
                    target: ref(target),
                    destination: target.position,
                    launchedAtTick: battle.tick,
                    elapsedTicks: 0,
                    hitAttempted: false,
                    snapshot,
                },
            },
        );

        return projectiles.add(initialized.state, initialized.value);
    };
}
