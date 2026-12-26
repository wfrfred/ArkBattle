import { blockerOf } from "../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as decrease from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker, blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as targetable from "../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import {
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { ownerOf } from "../../common/summon-owner.js";
import { belongsTo } from "./owner.js";

export function blockedDamage(
    scale: number,
    isFriend?: (battle: BattleState, source: Ref<Unit>, blocker: Unit) => boolean,
) {
    return Hooks.empty().set(damage.sourceFormula, {
        id: "tactician/blocked-damage",
        priority: 0,
        invoke(battle, { request, source }, parameters) {
            const target = request.target.get(battle);
            const blockingUnit =
                target !== undefined && blockable.hasBlockable(target)
                    ? blockerOf(battle, ref(target))?.get(battle)
                    : undefined;

            return {
                state: battle,
                value:
                    source !== null &&
                    blockingUnit !== undefined &&
                    (belongsTo(battle, blockingUnit, ownerOf(battle, source)) ||
                        isFriend?.(battle, source, blockingUnit))
                        ? {
                              ...parameters,
                              attack: {
                                  ...parameters.attack,
                                  multiplier: parameters.attack.multiplier * scale,
                              },
                          }
                        : parameters,
            };
        },
    });
}

export function blockedTaunt(taunt: number) {
    if (taunt === 0) {
        return Hooks.empty();
    }

    return Hooks.empty()
        .set(blocker.acquired, {
            id: "tactician/blocked-taunt",
            priority: 0,
            invoke(battle, { relation }) {
                const unit = relation.blocked.get(battle);

                return {
                    state:
                        unit !== undefined &&
                        targetable.hasTargetable(unit) &&
                        blockerOf(battle, relation.blocked) === relation.blocker
                            ? update(
                                  battle,
                                  ref(unit),
                                  targetable.setTauntContribution({
                                      id: `tactician/blocked-taunt/${relation.blocker.id}`,
                                      group: null,
                                      value: [modifier({ addition: taunt })],
                                  }),
                              )
                            : battle,
                    value: undefined,
                };
            },
        })
        .set(blocker.released, {
            id: "tactician/blocked-taunt",
            priority: 0,
            invoke(battle, { relation }) {
                const unit = relation.blocked.get(battle);

                return {
                    state:
                        unit !== undefined &&
                        targetable.hasTargetable(unit) &&
                        blockerOf(battle, relation.blocked) !== relation.blocker
                            ? update(
                                  battle,
                                  ref(unit),
                                  targetable.removeTauntContribution(
                                      `tactician/blocked-taunt/${relation.blocker.id}`,
                                  ),
                              )
                            : battle,
                    value: undefined,
                };
            },
        });
}

export type BlockedProtectionDefinition = effects.Definition<object, Unit & Vitality>;

export function blockedProtection(scale: number): BlockedProtectionDefinition {
    return {
        id: "tactician/blocked-protection",
        group: { type: "DEFAULT", id: "tactician/blocked-protection", priority: 1 - scale },
        initialize: () => ({}),
        onEnable(battle, self) {
            const recipient: Ref<Unit> = self.ref.host;

            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/blocked-protection`,
                    priority: 0,
                    invoke(current, context, pending) {
                        if (
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type !== "NORMAL"
                        ) {
                            return { state: current, value: pending };
                        }

                        const attacker = context.request.source?.get(current);

                        return {
                            state: current,
                            value:
                                attacker !== undefined &&
                                blockable.hasBlockable(attacker) &&
                                blockerOf(current, ref(attacker)) === recipient
                                    ? { ...pending, amount: pending.amount * scale }
                                    : pending,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/blocked-protection`),
            ),
    };
}

export function protectionHooks(scale: number | null) {
    if (scale === null) {
        return Hooks.empty();
    }

    const definition = blockedProtection(scale);

    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke: (battle, self) => ({
            state: hasVitality(self)
                ? effects.install(battle, ref(self), definition, {
                      source: ref(self),
                      scopes: [],
                      enabled: true,
                      expiration: { type: "INFINITE" },
                      resistable: false,
                      durable: false,
                  }).state
                : battle,
            value: undefined,
        }),
    });
}
