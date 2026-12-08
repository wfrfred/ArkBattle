import type { Result, State as BattleState } from "../../../core/battle/index.js";
import { assertNonnegativeSafeInteger } from "../../../core/common/assert.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import * as projectiles from "../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../core/tick.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { towards } from "./motion.js";

export interface State {
    readonly target: Ref<Unit>;
    readonly destination: WorldPosition;
}

const reachRadius = 0.1;

export function move(
    battle: BattleState,
    self: projectiles.Projectile<State>,
    speedPerTick: number,
    deltaTicks: number,
): {
    readonly position: WorldPosition;
    readonly destination: WorldPosition;
    readonly reached: boolean;
} {
    const target = self.state.target.get(battle);
    const destination = target?.position ?? self.state.destination;
    const { position, reached } = towards(
        self.position,
        destination,
        speedPerTick,
        deltaTicks,
        reachRadius,
    );

    return {
        position: reached && target !== undefined ? destination : position,
        destination,
        reached,
    };
}

interface ShotState<H extends Unit, T extends Unit, S extends object> extends State {
    readonly source: Ref<H>;
    readonly target: Ref<T>;
    readonly snapshot: S;
    readonly launchedAtTick: number;
    readonly elapsedTicks: number;
}

export interface Parameters {
    readonly id: string;
    readonly speedPerSecond: number;
    readonly lifetimeTicks: number;
}

export interface Impact<H extends Unit, T extends Unit, S extends object> {
    readonly source: Ref<H>;
    readonly target: Ref<T>;
    readonly snapshot: S;
    readonly position: WorldPosition;
    readonly reason: projectiles.EndReason;
}

export function create<H extends Unit & Sided, T extends Unit, S extends object>(
    { id, speedPerSecond, lifetimeTicks }: Parameters,
    impact: (battle: BattleState, context: Impact<H, T, S>) => BattleState,
) {
    type Definition = projectiles.Definition<ShotState<H, T, S>, projectiles.Slowable> &
        projectiles.Eliminatable["definition"];

    const speedPerTick = perSecondToPerTick(speedPerSecond);
    assertNonnegativeSafeInteger(lifetimeTicks, "projectile lifetimeTicks");

    const definition: Definition = {
        id,
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= lifetimeTicks) {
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
            const { source, target, snapshot } = self.state;

            return impact(battle, { source, target, snapshot, position: self.position, reason });
        },
    };

    return (
        battle: BattleState,
        host: Ref<H>,
        targetRef: Ref<T>,
        snapshot: S,
    ): Result<Ref<projectiles.Projectile> | null> => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (source?.lifecycle !== "ACTIVE" || target?.lifecycle !== "ACTIVE") {
            return { state: battle, value: null };
        }

        const initialized = projectiles.initialize<
            ShotState<H, T, S>,
            projectiles.Slowable,
            Definition
        >(battle, {
            definition,
            move: { contributions: [] },
            side: source.side.value,
            position: source.position,
            state: {
                source: host,
                target: targetRef,
                destination: target.position,
                launchedAtTick: battle.tick,
                elapsedTicks: 0,
                snapshot,
            },
        });

        return {
            state: projectiles.add(initialized.state, initialized.value),
            value: ref(initialized.value),
        };
    };
}
