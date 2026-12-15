import { Vec2 } from "../../../core/common/vector.js";
import { install } from "../../../core/effect/index.js";
import {
    attractImmunity,
    fearImmunity,
    frozenImmunity,
    levitateImmunity,
    paralysisImmunity,
    silenceImmunity,
    sleepImmunity,
    stunImmunity,
    trembleImmunity,
    type ImmunityDefinition,
} from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";
import { entered, ref, update } from "../../../core/unit/index.js";
import {
    hasAction,
    hasExecution,
    setCooldown,
} from "../../../core/unit/capability/action/index.js";
import { fromVector, hasFacing, turn } from "../../../core/unit/capability/facing/index.js";
import {
    hasLocomotion,
    setRestriction,
    type Restriction,
} from "../../../core/unit/capability/locomotion/index.js";
import { hasRoute, movementTarget } from "../../../core/unit/capability/route/index.js";
import type { Immunity } from "./parameters.js";

const immunityEffects: Record<Immunity, ImmunityDefinition> = {
    SILENCE: silenceImmunity,
    SLEEP: sleepImmunity,
    STUN: stunImmunity,
    FROZEN: frozenImmunity,
    LEVITATE: levitateImmunity,
    FEAR: fearImmunity,
    ATTRACT: attractImmunity,
    PARALYSIS: paralysisImmunity,
    TREMBLE: trembleImmunity,
};

export function innateImmunities(immunities: readonly Immunity[]) {
    let hooks = Hooks.empty();

    for (const immunity of immunities) {
        const definition = immunityEffects[immunity];
        hooks = hooks.set(entered, {
            id: definition.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                const result = install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                });

                return { state: result.state, value: undefined };
            },
        });
    }

    return hooks;
}

export function initialCooldown(actionId: string, ticks: number): Hooks {
    return Hooks.empty().set(entered, {
        id: `enemy/initial-cooldown/${actionId}`,
        priority: 0,
        invoke(battle, self) {
            if (hasAction(self)) {
                const action = self.action.actions.get(actionId)!;
                battle = setCooldown(battle, ref(action), {
                    periodTicks: ticks,
                    readyAtTick: battle.tick + ticks,
                });
            }

            return { state: battle, value: undefined };
        },
    });
}

const castingRestriction: Restriction = {
    allows: (battle, { self }) => !hasAction(self) || !hasExecution(battle, ref(self), null),
};

export const stopDuringAction = Hooks.empty().set(entered, {
    id: "enemy/restrict-movement-during-action",
    priority: 0,
    invoke(battle, self) {
        if (hasLocomotion(self)) {
            battle = update(
                battle,
                ref(self),
                setRestriction({ id: "attack-casting", group: null, value: castingRestriction }),
            );
        }

        return { state: battle, value: undefined };
    },
});

export const faceRouteOnEntry = Hooks.empty().set(entered, {
    id: "enemy/face-route",
    priority: 0,
    invoke(battle, self) {
        const current = ref(self).get(battle);
        if (current !== undefined && hasRoute(current) && hasFacing(current)) {
            const target = movementTarget(battle, ref(current));
            const direction =
                target === null ? null : fromVector(Vec2.sub(target.nextPoint, current.position));
            if (direction !== null) {
                battle = turn(battle, ref(current), direction, "FORCED");
            }
        }

        return { state: battle, value: undefined };
    },
});
