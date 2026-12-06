import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import {
    faceTarget,
    type Attack,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { allows } from "../../../../../core/restriction.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";

import { candidates, targets } from "../targeting.js";
import type { Greythroat } from "./unit.js";

export interface Session {
    readonly inSession: boolean;
}

export interface Volley {
    readonly scale: number;
}

export const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 5,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 2 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: { inSession: false } }),
} as const;

const launch = createBolt<Greythroat, { readonly power: number; readonly scale: number }>(
    "projectile_swllow",
    10,
    (battle, host, target, snapshot) => {
        const attacker = host.get(battle);
        const source = attacker === undefined ? null : host;

        const request = damage.createRequest({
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
    return candidates(battle, unit).some(() => true);
}

export function prepare(
    battle: BattleState,
    unit: Greythroat,
    session: Session,
    timing: AttackSpeedTiming,
    scale: number,
) {
    return {
        state: battle,
        value: {
            targets: targets(battle, unit),
            timing: session.inSession ? { ...timing, beginTicks: 0 } : timing,
            data: { scale },
        },
    };
}

export function callbacks<E extends Volley>(): Pick<
    PreparedDefinition<Session, E, Greythroat>,
    "onStart" | "output" | "onEnd"
> {
    return {
        onStart(battle, host, self, action) {
            battle = actions.setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self) {
            return launch(battle, host, self.state.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                scale: self.state.data.scale,
            });
        },
        onEnd(battle, _host, _self, action, end) {
            return end.type === "CANCELLED"
                ? actions.setState(battle, action, { inSession: false })
                : battle;
        },
    };
}

export function createNormal<E extends Volley>() {
    return {
        ...callbacks<E>(),
        prepare: (battle: BattleState, host: Ref<Greythroat>, self: actions.Action<Session>) =>
            prepare(battle, host.get(battle)!, self.state, normalTiming, 1),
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
