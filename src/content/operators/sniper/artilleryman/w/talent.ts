import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { isStunned } from "../../../../../core/effects/abnormal/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import {
    hasTargetable,
    removeTauntContribution,
    setTauntContribution,
    type Targetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    update,
    setHook,
    removeHook,
    tick,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { attackCandidates } from "../targeting.js";
import type { Parameters } from "./parameters.js";

function permanent(source: effects.Initial["source"]): effects.Initial {
    return {
        source,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
}

export function ambush(config: Parameters["ambush"]) {
    if (config === null) {
        return Hooks.empty();
    }

    const evade = dodge(config.chance, ["PHYSICAL", "ARTS"]);
    const effect = effects.composeEffect<object, Unit & Targetable & Vitality, [typeof evade]>(
        {
            id: "w/ambush",
            group: null,
            initialize: () => ({}),
            onEnable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    setTauntContribution({
                        id: `@effect/${self.id}/taunt`,
                        group: null,
                        value: [modifier({ addition: config.taunt })],
                    }),
                ),
            onDisable: (battle, self) =>
                update(battle, self.ref.host, removeTauntContribution(`@effect/${self.id}/taunt`)),
        },
        [evade],
    );

    return Hooks.empty().set(entered, {
        id: effect.id,
        priority: 0,
        invoke(battle, self) {
            const due = battle.tick + config.delay;

            return {
                state: update(
                    battle,
                    ref(self),
                    setHook(tick, {
                        id: effect.id,
                        priority: 0,
                        accepts: (state) => state.tick >= due,
                        invoke(state, current) {
                            if (!hasVitality(current) || !hasTargetable(current)) {
                                return { state, value: undefined };
                            }

                            const host = ref(current);
                            state = update(state, host, removeHook(tick, effect.id));

                            return {
                                state: effects.install(state, host, effect, permanent(host)).state,
                                value: undefined,
                            };
                        },
                    }),
                ),
                value: undefined,
            };
        },
    });
}

export function stunnedDamage(scale: Parameters["stunScale"]) {
    if (scale === null) {
        return Hooks.empty();
    }

    const child: effects.Definition<object, Unit & Vitality> = {
        id: "w/stunned-damage",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/stunned-damage`,
                    priority: 0,
                    invoke(state, context, pending) {
                        if (
                            pending.type !== "NORMAL" ||
                            context.type !== "DAMAGE" ||
                            context.basis.type !== "PHYSICAL" ||
                            context.request.nature === "LOSS" ||
                            !isStunned(state, self.ref.host)
                        ) {
                            return { state, value: pending };
                        }

                        return { state, value: { ...pending, amount: pending.amount * scale } };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(receiving, `@effect/${self.id}/stunned-damage`),
            ),
    };
    const aura = contactAura(
        "w/stunned-aura",
        child,
        attackCandidates,
        (_battle, _owner, target): target is Unit & Vitality => hasVitality(target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self) || !hasRange(self) || !hasOccupancy(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: effects.install(battle, host, aura, permanent(host)).state,
                value: undefined,
            };
        },
    });
}

export function growth(config: Parameters["growth"]) {
    if (config === null) {
        return Hooks.empty();
    }

    const contribution = (id: string, stacks: number) =>
        setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: config.attack * stacks })],
        });
    const effect: effects.Definition<{ next: number; stacks: number }, Unit & Offense & Vitality> =
        {
            id: "w/attack-growth",
            group: null,
            initialize: (battle) => ({ next: battle.tick + TICKS_PER_SECOND, stacks: 0 }),
            onEnable(battle, self) {
                const host = self.ref.host;
                const id = `@effect/${self.id}/attack`;
                if (self.state.stacks > 0) {
                    battle = update(battle, host, contribution(id, self.state.stacks));
                }

                return update(
                    battle,
                    host,
                    setHook(receiving, {
                        id,
                        priority: 0,
                        invoke(state, context, pending) {
                            const current = ref(self).get(state);
                            if (
                                pending.type === "CANCELLED" ||
                                context.type !== "DAMAGE" ||
                                context.request.nature === "LOSS" ||
                                current?.lifecycle !== "ACTIVE" ||
                                current.state.stacks === 0
                            ) {
                                return { state, value: pending };
                            }

                            state = effects.setState(state, ref(self), {
                                ...current.state,
                                stacks: 0,
                            });

                            return {
                                state: update(state, host, removeAttackContribution(id)),
                                value: pending,
                            };
                        },
                    }),
                );
            },
            onTick(battle, self) {
                if (battle.tick < self.state.next) {
                    return battle;
                }

                const stacks = Math.min(config.limit, self.state.stacks + 1);
                battle = effects.setState(battle, ref(self), {
                    next: battle.tick + TICKS_PER_SECOND,
                    stacks,
                });

                if (stacks === self.state.stacks) {
                    return battle;
                }

                return update(
                    battle,
                    self.ref.host,
                    contribution(`@effect/${self.id}/attack`, stacks),
                );
            },
            onDisable(battle, self) {
                const id = `@effect/${self.id}/attack`;

                return update(
                    battle,
                    self.ref.host,
                    compose(removeHook(receiving, id), removeAttackContribution(id)),
                );
            },
        };

    return Hooks.empty().set(entered, {
        id: effect.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasOffense(self) || !hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: effects.install(battle, host, effect, permanent(host)).state,
                value: undefined,
            };
        },
    });
}
