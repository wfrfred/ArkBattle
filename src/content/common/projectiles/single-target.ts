import type { State as BattleState } from "../../../core/battle/index.js";
import { assertNonnegativeSafeInteger } from "../../../core/common/assert.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import * as projectiles from "../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../core/tick.js";
import type { Classification } from "../../../core/unit/capability/classification/index.js";
import {
    canReceiveHp,
    isAlive,
    type Vitality,
} from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import * as tracking from "./tracking.js";

interface State<H extends Unit, S extends object> extends tracking.State {
    readonly source: Ref<H>;
    readonly target: Ref<Unit & Vitality>;
    readonly snapshot: S;
    readonly launchedAtTick: number;
    readonly elapsedTicks: number;
}

export interface Parameters {
    readonly id: string;
    readonly speedPerSecond: number;
    readonly lifetimeTicks: number;
}

export function create<H extends Unit & Classification, S extends object>(
    { id, speedPerSecond, lifetimeTicks }: Parameters,
    impact: (
        battle: BattleState,
        source: Ref<H>,
        target: Ref<Unit & Vitality>,
        snapshot: S,
    ) => BattleState,
) {
    type Definition = projectiles.Definition<State<H, S>, projectiles.Slowable> & {
        readonly eliminatable: true;
    };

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

            const moved = tracking.move(battle, self, speedPerTick, delta);
            battle = projectiles.update(battle, identity, {
                position: moved.position,
                state: { ...self.state, elapsedTicks, destination: moved.destination },
            });

            return moved.reached ? projectiles.remove(battle, identity, "ARRIVED") : battle;
        },
        onEnd(battle, self, reason) {
            const { source, target, snapshot } = self.state;
            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            return impact(battle, source, target, snapshot);
        },
    };

    return (
        battle: BattleState,
        host: Ref<H>,
        targetRef: Ref<Unit & Vitality>,
        snapshot: S,
    ): BattleState => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (source?.lifecycle !== "ACTIVE" || target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
            return battle;
        }

        const initialized = projectiles.initialize<State<H, S>, projectiles.Slowable, Definition>(
            battle,
            {
                definition,
                move: { contributions: [] },
                side: source.definition.classification.side,
                position: source.position,
                state: {
                    source: host,
                    target: targetRef,
                    destination: target.position,
                    launchedAtTick: battle.tick,
                    elapsedTicks: 0,
                    snapshot,
                },
            },
        );

        return projectiles.add(initialized.state, initialized.value);
    };
}
