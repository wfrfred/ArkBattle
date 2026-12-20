import type { State as BattleState } from "../../../../core/battle/index.js";
import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { isFrozen, stun, suppressWhile } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect, isEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as layer from "../../../../core/unit/capability/layer/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & layer.Layer & Shiftable & blockable.Blockable;

const id = "auspicious-parrot/flight";
const speedId = "auspicious-parrot/speed";
const interval = secondsToTicks(0.05);

export function grounded(battle: BattleState, self: Unit) {
    return effects
        .forHost(battle, ref(self))
        .some(
            (effect) =>
                effect.definition.id === id &&
                effect.lifecycle === "ACTIVE" &&
                !isEffectiveEffect(battle, effect),
        );
}

function airborne(stunTicks: number): effects.Definition<object, Host> {
    const definition: effects.Definition<object, Host> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    layer.setContribution({
                        id,
                        group: { id: "layer", priority: 0 },
                        value: "AIR",
                    }),
                    shiftable.setRestriction({
                        id,
                        group: null,
                        value: { allows: () => false },
                    }),
                    blockable.removeRestriction(id),
                ),
            ),
        onDisable(battle, self) {
            const host = self.ref.host;
            battle = update(
                battle,
                host,
                compose(
                    layer.removeContribution(id),
                    shiftable.removeRestriction(id),
                    blockable.setRestriction({
                        id,
                        group: null,
                        value: { allows: () => false },
                    }),
                ),
            );

            if (self.lifecycle === "ENDING" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = effects.removeMatching(
                battle,
                host,
                (e) => e.definition.id === speedId,
                "LANDED",
            );

            return effects.install(battle, host, stun, {
                source: host,
                scopes: [],
                expiration: effects.duration(stunTicks),
                enabled: true,
                resistable: true,
                durable: false,
            }).state;
        },
    };

    return suppressWhile(definition, ["STUN", "LEVITATE", "GROUND_BOUND"]);
}

interface Thaw {
    readonly marked: boolean;
    readonly started: number;
}

const thaw: effects.Definition<Thaw, Unit> = {
    id: "auspicious-parrot/thaw",
    group: null,
    initialize: (battle) => ({ marked: false, started: battle.tick }),
    onDisable(battle, self) {
        const host = self.ref.host;

        return self.lifecycle !== "ENDING" &&
            isFrozen(battle, host) &&
            hasEffectiveEffect(battle, host, { id })
            ? effects.setState(battle, ref(self), { ...self.state, marked: true })
            : battle;
    },
    onTick(battle, self) {
        const host = self.ref.host;
        if (
            !self.state.marked ||
            (battle.tick - self.state.started + 1) % interval !== 0 ||
            isFrozen(battle, host)
        ) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), { ...self.state, marked: false });

        return effects.install(battle, host, stun, {
            source: host,
            scopes: [],
            expiration: effects.duration(interval),
            enabled: true,
            resistable: true,
            durable: false,
        }).state;
    },
};

export function flight({ speedScale, speedTicks, stunTicks }: Parameters): Hooks {
    const hover = airborne(stunTicks);
    // Only the thaw observer pauses during a freeze. The flight mode stays active.
    const watch = suppressWhile(thaw, ["FROZEN"]);
    const speed: effects.Definition<object, Unit & locomotion.Locomotion> = {
        id: speedId,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: speedId,
                    group: null,
                    value: [modifier({ finalScaler: speedScale })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, locomotion.removeSpeedContribution(speedId)),
    };

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (
                    layer.hasLayer(self) &&
                    shiftable.hasShiftable(self) &&
                    blockable.hasBlockable(self)
                ) {
                    const host = ref(self);
                    const initial: effects.Initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    };
                    battle = effects.install(battle, host, hover, initial).state;
                    battle = effects.install(battle, host, watch, initial).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(receiving, {
            id: speedId,
            priority: 0,
            invoke(battle, context, pending) {
                const { request } = context;
                const unit = request.target.get(battle);
                if (
                    context.type === "DAMAGE" &&
                    context.request.nature !== "LOSS" &&
                    unit?.lifecycle === "ACTIVE" &&
                    locomotion.hasLocomotion(unit) &&
                    hasEffectiveEffect(battle, request.target, hover)
                ) {
                    const host = ref(unit);
                    battle = update(battle, host, removeHook(receiving, speedId));
                    battle = effects.install(battle, host, speed, {
                        source: host,
                        scopes: [],
                        expiration: effects.duration(speedTicks),
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state;
                }

                return { state: battle, value: pending };
            },
        });
}
