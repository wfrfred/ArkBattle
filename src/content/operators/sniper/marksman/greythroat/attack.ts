import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Action } from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import {
    roundHit,
    type Attack,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hasTarget, targets } from "../targeting.js";
import type { Greythroat } from "./unit.js";

export interface Volley {
    readonly scale: number;
}

const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 5,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 2 }],
    minScale: 0,
    maxScale: null,
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: session.initialize,
} as const;

const launch = singleTarget.create<
    Greythroat,
    { readonly power: number; readonly scale: number; readonly attackHit: AttackHit }
>(
    { id: "projectile_swllow", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
    (battle, host, target, snapshot) => {
        const attacker = host.get(battle);
        const source = attacker === undefined ? null : host;

        const request = damage.createRequest({
            attackHit: snapshot.attackHit,
            source,
            target,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power:
                        attacker === undefined
                            ? snapshot.power
                            : offense.resolveAttack(battle, attacker),
                    multiplier: snapshot.scale,
                },
            },
        });

        return damage.deal(battle, request).state;
    },
);

export function prepare(
    battle: BattleState,
    unit: Greythroat,
    timing: ScaledAttackTiming,
    scale: number,
) {
    return {
        state: battle,
        value: {
            hitType: "PHYSICAL" as const,
            targets: targets(battle, unit, 1),
            timing,
            data: { scale },
        },
    };
}

export function callbacks<E extends Volley>(): Pick<
    PreparedAttackDefinition<session.State, E, Greythroat>,
    "onStart" | "output" | "onEnd"
> {
    return {
        onStart: session.faceTargetOnStart,
        output(battle, host, self) {
            return launch(battle, host, self.state.round.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                scale: self.state.round.data.scale,
                attackHit: roundHit(self.state.round),
            });
        },
        onEnd: session.onEnd,
    };
}

export function normalBehavior<E extends Volley>() {
    return {
        ...callbacks<E>(),
        prepare: (battle: BattleState, host: Ref<Greythroat>, self: Action<session.State>) =>
            prepare(battle, host.get(battle)!, session.timing(self.state, normalTiming), 1),
    };
}

export function configure<E extends Volley>(attack: Attack<session.State, E, Greythroat>) {
    return {
        definitions: [attack],
        select(battle: BattleState, self: Greythroat) {
            return session.select(battle, self, attack, hasTarget(battle, self));
        },
    };
}
