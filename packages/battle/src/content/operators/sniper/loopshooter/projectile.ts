import type { State as BattleState } from "../../../../core/battle/index.js";
import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { towards } from "../../../common/projectiles/motion.js";
import { move } from "../../../common/projectiles/tracking.js";
import type { Operator } from "../../common/unit.js";
import * as gate from "./gate.js";

export type Target = Unit & Vitality;

export interface Snapshot {
    readonly source: Ref<Operator>;
    readonly selectionSource: Operator;
    readonly power: number;
    readonly attackHit: AttackHit;
}

export interface Flight extends Snapshot {
    readonly target: Ref<Target>;
    readonly destination: WorldPosition;
    readonly elapsedTicks: number;
}

export type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export type Shot<S extends Flight> = projectiles.Projectile<S> & Capabilities;

export type Definition<S extends Flight> = projectiles.Definition<S, Capabilities> &
    projectiles.Eliminatable["definition"];

export const outboundSpeed = 15;

const returnSpeed = outboundSpeed * 0.25;
const reachRadius = 0.1;

export function launch<S extends Flight>(
    definition: Definition<S>,
    parameters: (flight: Flight) => S,
) {
    return (
        battle: BattleState,
        host: Ref<Operator>,
        receiver: Ref<Target>,
        attackHit: AttackHit,
    ) => {
        const source = host.get(battle);
        const target = receiver.get(battle);
        if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, receiver)) {
            return battle;
        }

        const initialized = projectiles.initialize<S, Capabilities, typeof definition>(battle, {
            definition,
            side: source.side.value,
            position: source.position,
            move: { contributions: [] },
            state: parameters({
                source: host,
                selectionSource: source,
                power: resolveAttack(battle, source),
                attackHit,
                target: receiver,
                destination: target!.position,
                elapsedTicks: 0,
            }),
        });
        battle = projectileEvent.launch(initialized.state, initialized.value, host);

        return gate.register(battle, host, ref(initialized.value));
    };
}

export function output(
    battle: BattleState,
    snapshot: Snapshot,
    target: Ref<Target>,
    scale: number,
    attackHit: AttackHit | null,
): BattleState {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const source = snapshot.source.get(battle);
    const request = damage.createRequest({
        source: source === undefined ? null : snapshot.source,
        killer: snapshot.source,
        target,
        attackHit,
        applyWay: "RANGED",
        parameters: {
            type: "PHYSICAL",
            attack: {
                power: source === undefined ? snapshot.power : resolveAttack(battle, source),
                multiplier: scale,
            },
        },
    });

    return damage.deal(battle, request).state;
}

export function advanceAge<S extends Flight>(
    battle: BattleState,
    self: Shot<S>,
    lifetimeTicks: number,
) {
    const elapsedTicks = self.state.elapsedTicks + projectiles.resolveMoveScale(self);
    const next = projectiles.update(battle, ref(self), { state: { ...self.state, elapsedTicks } });

    return elapsedTicks >= lifetimeTicks ? projectiles.remove(next, ref(self), "EXPIRED") : next;
}

export function fly<S extends Flight>(battle: BattleState, self: Shot<S>, speedPerSecond: number) {
    const moved = move(
        battle,
        self,
        perSecondToPerTick(speedPerSecond),
        projectiles.resolveMoveScale(self),
    );

    return {
        state: projectiles.update(battle, ref(self), {
            position: moved.position,
            state: { ...self.state, destination: moved.destination },
        }),
        reached: moved.reached,
    };
}

export function returnToSource<S extends Flight>(battle: BattleState, self: Shot<S>) {
    const source = self.state.source.get(battle);
    if (source?.lifecycle !== "ACTIVE") {
        return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
    }

    const moved = towards(
        self.position,
        source.position,
        perSecondToPerTick(returnSpeed),
        projectiles.resolveMoveScale(self),
        reachRadius,
    );

    battle = projectiles.update(battle, ref(self), { position: moved.position });

    return moved.reached ? projectiles.remove(battle, ref(self), "ARRIVED") : battle;
}

export function release<S extends Flight>(battle: BattleState, self: Shot<S>) {
    return gate.release(battle, self.state.source, ref(self));
}

interface ReturnFlight extends Flight {
    readonly returning: boolean;
}

export function normalProjectile(id: string) {
    const definition: Definition<ReturnFlight> = {
        id,
        eliminatable: true,
        target: (_battle, { state }) => (state.returning ? state.source : state.target),
        onTick(battle, self) {
            const identity = ref(self);
            battle = advanceAge(battle, self, secondsToTicks(10));
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            if (current.state.returning) {
                return returnToSource(battle, current);
            }

            const progress = fly(battle, current, outboundSpeed);
            battle = progress.state;

            if (!progress.reached) {
                return battle;
            }

            if (canReceiveHp(battle, current.state.target)) {
                battle = projectileEvent.impact(
                    battle,
                    identity.get(battle)!,
                    current.state.target,
                );
            }

            battle = projectiles.update(battle, identity, {
                state: { ...identity.get(battle)!.state, returning: true },
            });

            return output(battle, current.state, current.state.target, 1, current.state.attackHit);
        },
        onEnd(battle, self, reason) {
            if (!self.state.returning && (reason === "EXPIRED" || reason === "EXPLICIT")) {
                if (canReceiveHp(battle, self.state.target)) {
                    battle = projectileEvent.impact(battle, self, self.state.target);
                }

                battle = output(battle, self.state, self.state.target, 1, self.state.attackHit);
            }

            return release(battle, self);
        },
    };

    return launch(definition, (flight) => ({ ...flight, returning: false }));
}
