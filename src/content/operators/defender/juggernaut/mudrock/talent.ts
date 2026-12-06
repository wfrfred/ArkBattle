import { Hooks } from "../../../../../core/hook.js";
import * as unitHooks from "../../../../../core/unit/hook.js";
import {
    hasClassification,
    hasFilterTag,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    entered,
    ref,
    update as updateUnit,
    ref as unitRef,
    type Unit,
} from "../../../../../core/unit/index.js";
import { hasSkill, modify } from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { cancel, receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import {
    type Definition as EffectDefinition,
    type Effect,
    ref as effectRef,
    setState,
    install,
} from "../../../../../core/effect/index.js";
import { healSelf } from "./healing.js";

export interface ShieldState {
    readonly layers: number;
    readonly timer: number;
    readonly lastTick: number;
}

export interface ShieldParameters {
    readonly interval: number;
    readonly initialLayers: number;
    readonly capacity: number;
    readonly healRatio: number;
    readonly extraSp: number;
}

export const SHIELD = "mudrock/shield";

export function isMudrockShield(effect: Effect): effect is Effect<ShieldState, Unit & Vitality> {
    return effect.definition.id === SHIELD;
}

function hasSarkazTag(unit: Unit | undefined): boolean {
    return unit !== undefined && hasClassification(unit) && hasFilterTag(unit, "sarkaz");
}

function shieldEffect({
    interval,
    initialLayers,
    capacity,
    healRatio,
    extraSp,
}: ShieldParameters): EffectDefinition<ShieldState, Unit & Vitality> {
    const definition: EffectDefinition<ShieldState, Unit & Vitality> = {
        id: SHIELD,
        group: null,
        initialize: (state) => ({ layers: initialLayers, timer: interval, lastTick: state.tick }),
        onInstall: (state, self) => {
            const ref = effectRef(self);

            return updateUnit(
                state,
                self.ref.host,
                unitHooks.setHook(receiving, {
                    id: `${SHIELD}/${self.id}`,
                    priority: 0,
                    accepts: (_battle, context) =>
                        context.type === "DAMAGE" && context.request.nature !== "LOSS",
                    invoke(state, context, pending) {
                        const shield = ref.get(state);
                        if (
                            pending.type === "CANCELLED" ||
                            pending.amount <= 0 ||
                            shield?.lifecycle !== "ACTIVE"
                        ) {
                            return { state, value: pending };
                        }

                        const received =
                            shield.state.layers > 0
                                ? cancel(pending, "BLOCKED", context.forbidden)
                                : pending;
                        if (received.type === "CANCELLED") {
                            state = setState(state, ref, {
                                ...shield.state,
                                layers: shield.state.layers - 1,
                            });
                            state = healSelf(state, self.ref.host, healRatio);
                            const current = self.ref.host.get(state);
                            if (current !== undefined && hasSkill(current)) {
                                state = modify(state, unitRef(current), extraSp, false).state;
                            }

                            return {
                                state,
                                value: received,
                            };
                        }

                        return { state, value: pending };
                    },
                }),
            );
        },
        onEnd: (state, self) =>
            updateUnit(
                state,
                self.ref.host,
                unitHooks.removeHook(receiving, `${SHIELD}/${self.id}`),
            ),
        onTick(state, self) {
            const elapsed = state.tick - self.state.lastTick;
            if (elapsed <= 0) {
                return state;
            }

            const remaining = self.state.timer - elapsed;
            const pulses = remaining <= 0 ? Math.floor(-remaining / interval) + 1 : 0;

            return setState(state, effectRef(self), {
                ...self.state,
                layers: Math.min(capacity, self.state.layers + pulses),
                timer: remaining + pulses * interval,
                lastTick: state.tick,
            });
        },
    };

    return definition;
}

export function shieldHooks(parameters: ShieldParameters): Hooks {
    const shield = shieldEffect(parameters);

    return Hooks.empty().set(entered, {
        id: "mudrock/install-initial-effects",
        priority: 0,
        invoke(battle, self) {
            return {
                state: hasVitality(self)
                    ? install(battle, ref(self), shield, {
                          source: null,
                          scopes: [],
                          resistable: false,
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }).state
                    : battle,
                value: undefined,
            };
        },
    });
}

export function sarkazResistance(reduction: number): Hooks {
    return reduction === 0
        ? Hooks.empty()
        : Hooks.empty().set(receiving, {
              id: "mudrock/sarkaz-resistance",
              priority: 0,
              accepts(state, context, pending) {
                  return (
                      context.type === "DAMAGE" &&
                      context.request.nature !== "LOSS" &&
                      pending.type === "NORMAL" &&
                      pending.amount > 0 &&
                      hasSarkazTag(context.request.source?.get(state))
                  );
              },
              invoke: (state, _context, pending) => ({
                  state,
                  value: { ...pending, amount: pending.amount * (1 - reduction) },
              }),
          });
}
