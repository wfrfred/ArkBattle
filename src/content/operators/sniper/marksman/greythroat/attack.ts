import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import {
    roundHit,
    faceTarget,
    type Attack,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";

import { allows } from "../../../../../core/restriction.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";

import { targets } from "../targeting.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { all } from "../../../../../core/unit/index.js";
import type { Greythroat } from "./unit.js";

export interface Session {
    readonly inSession: boolean;
}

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
    initialize: (battle: BattleState) => ({ state: battle, value: { inSession: false } }),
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

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    },
);

export function hasTarget(battle: BattleState, unit: Greythroat): boolean {
    return all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(unit.position, fromTiles(unit.range.tiles, unit.occupancy.direction)),
        )
        .some(() => true);
}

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
    PreparedAttackDefinition<Session, E, Greythroat>,
    "onStart" | "output" | "onEnd"
> {
    return {
        onStart(battle, host, self, action) {
            battle = actions.setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self) {
            return launch(battle, host, self.state.round.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                scale: self.state.round.data.scale,
                attackHit: roundHit(self.state.round),
            });
        },
        onEnd(battle, _host, _self, action, end) {
            return end.type === "CANCELLED"
                ? actions.setState(battle, action, { inSession: false })
                : battle;
        },
    };
}

export function normalBehavior<E extends Volley>() {
    return {
        ...callbacks<E>(),
        prepare: (battle: BattleState, host: Ref<Greythroat>, self: actions.Action<Session>) =>
            prepare(
                battle,
                host.get(battle)!,
                self.state.inSession ? { ...normalTiming, beginTicks: 0 } : normalTiming,
                1,
            ),
    };
}

export function configure<E extends Volley>(attack: Attack<Session, E, Greythroat>) {
    return {
        definitions: [attack],
        select(battle: BattleState, self: Greythroat) {
            const current = self.action.actions.get(attack)!;
            if (
                !hasTarget(battle, self) ||
                !allows(battle, { self, definition: attack }, self.action.restrictions)
            ) {
                if (current.execution === null && current.state.inSession) {
                    battle = actions.setState(battle, ref(current), { inSession: false });
                }

                return { state: battle, value: [] };
            }

            return { state: battle, value: [attack.id] };
        },
    };
}
