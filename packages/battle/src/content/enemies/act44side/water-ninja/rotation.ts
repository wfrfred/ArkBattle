import {
    defineContentEvent,
    emitContentEvent,
    type State as BattleState,
} from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { disarm, forceDisarm, silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { allows } from "../../../../core/restriction.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { shiftable, unbalance } from "../../../../core/unit/capability/shifting/index.js";
import { all, ref, removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { WaterNinja } from "./unit.js";

export const rotationStarted = defineContentEvent<{ readonly host: Ref<WaterNinja> }>(
    "water-ninja.rotation.started",
);

export const rotationEnded = defineContentEvent<{ readonly host: Ref<WaterNinja> }>(
    "water-ninja.rotation.ended",
);

const rotationId = "water-ninja/rotation";

export function isRotating(battle: BattleState, self: Unit) {
    return hasEffectiveEffect(battle, ref(self), { id: rotationId });
}

const transition: effects.Definition<object, WaterNinja> = {
    id: "water-ninja/transition",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        update(
            state,
            self.ref.host,
            locomotion.setRestriction({
                id: self.definition.id,
                group: null,
                value: { allows: () => false },
            }),
        ),
    onDisable: (state, self) =>
        update(state, self.ref.host, locomotion.removeRestriction(self.definition.id)),
};

const immobilized = effects.composeEffect(transition, [disarm, forceDisarm]);

function immobilize(battle: BattleState, host: Ref<WaterNinja>, ticks: number) {
    return effects.install(battle, host, immobilized, {
        source: host,
        scopes: [],
        expiration: effects.duration(ticks),
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}

function strike(battle: BattleState, host: Ref<WaterNinja>, { radius, scale }: Parameters) {
    const self = host.get(battle)!;
    const definition = self.action.actions.get("normal-attack")!.definition;
    if (!allows(battle, { self, definition }, self.action.restrictions)) {
        return battle;
    }

    const targets = all(battle)
        .filter(targeting.damage(self, (r) => r === camouflageRestriction)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref)
        .toArray();

    for (const target of targets) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE") {
            break;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source: host,
                target,
                applyWay: "MELEE",
                attackHit: null,
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, source), multiplier: scale },
                },
            }),
        ).state;
    }

    return battle;
}

interface Rotation {
    readonly started: number;
    readonly next: number;
}

export function rotation(parameters: Parameters) {
    const { cooldownTicks, rotateTicks, protectTicks, intervalTicks } = parameters;
    const spin: effects.Definition<Rotation, WaterNinja> = {
        id: rotationId,
        group: null,
        initialize: (battle) => ({ started: battle.tick, next: battle.tick + intervalTicks }),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(unbalance.ended, {
                    id: `@effect/${self.id}/settled`,
                    priority: 0,
                    invoke(battle, { reason }) {
                        const active = identity.get(battle);
                        if (
                            reason !== "HOST_UNAVAILABLE" &&
                            active?.lifecycle === "ACTIVE" &&
                            active.ref.host.get(battle)?.lifecycle === "ACTIVE" &&
                            battle.tick >= active.state.started + protectTicks
                        ) {
                            battle = effects.remove(battle, identity, "SETTLED");
                        }

                        return { state: battle, value: undefined };
                    },
                }),
            );
        },
        onDisable(battle, self) {
            return update(
                battle,
                self.ref.host,
                removeHook(unbalance.ended, `@effect/${self.id}/settled`),
            );
        },
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                ...self.state,
                next: self.state.next + intervalTicks,
            });

            return strike(battle, self.ref.host, parameters);
        },
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || (reason !== "SETTLED" && reason !== "EXPIRED")) {
                return battle;
            }

            battle = action.resetCooldown(battle, ref(owner.action.actions.get(start)!));
            battle = emitContentEvent(battle, rotationEnded, { host });

            return immobilize(battle, host, 15);
        },
    };
    const trigger: action.Definition<object, object, WaterNinja> = {
        id: "switch-mode-trigger",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onStart(battle, host) {
            battle = effects.install(battle, host, spin, {
                source: host,
                scopes: [],
                expiration: effects.duration(rotateTicks),
                enabled: true,
                resistable: false,
                durable: true,
            }).state;

            const owner = host.get(battle);
            if (owner?.lifecycle === "ACTIVE" && isRotating(battle, owner)) {
                battle = emitContentEvent(battle, rotationStarted, { host });
            }

            return immobilize(battle, host, 14);
        },
        onTick: (battle, _host, self) => action.finish(battle, ref(self)),
    };

    const start = silenceableAction(trigger, "BLOCK_START");

    function select(state: BattleState, self: WaterNinja) {
        const host = ref(self);
        const skill = self.action.actions.get(start)!;
        if (
            shiftable.isUnbalanced(self) ||
            action.hasExecution(state, host, null) ||
            effects
                .forHost(state, host)
                .some((e) => e.definition === spin || e.definition === immobilized)
        ) {
            return { state, value: [] };
        }

        return {
            state,
            value: action.canStart(state, ref(skill)) ? [start.id] : ["normal-attack"],
        };
    }

    return { start, select };
}
