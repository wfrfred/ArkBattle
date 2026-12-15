import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import {
    applyColdForEnemy,
    frozenForAlly,
    frozenForEnemy,
} from "../../../../../core/effects/abnormal/index.js";
import { isInvincible, isUndead } from "../../../../../core/effects/protection/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { enemies } from "../attack.js";
import type { Parameters } from "./parameters.js";

export function blessing(talent: NonNullable<Parameters["blessing"]>) {
    const id = "pramanix-the-prerita/blessing";

    return Hooks.empty()
        .set(receiving, {
            id,
            priority: 0,
            invoke(battle, context, pending) {
                if (context.type === "DAMAGE" && context.request.nature !== "LOSS") {
                    const source = context.request.source?.get(battle);
                    const self = context.request.target.get(battle);
                    if (
                        self &&
                        hasSide(self) &&
                        source &&
                        !isInvincible(battle, ref(source)) &&
                        targeting.damage(self, (r) => r === camouflageRestriction)(battle)(source)
                    ) {
                        battle = applyColdForEnemy(
                            battle,
                            ref(source),
                            ref(self),
                            talent.coldTicks,
                        );
                    }
                }

                return { state: battle, value: pending };
            },
        })
        .set(vitality.lossCommitting, {
            id,
            priority: 0,
            invoke(battle, { request, received }, pending) {
                const self = request.target.get(battle);
                if (
                    pending.hp > 0 ||
                    self?.lifecycle !== "ACTIVE" ||
                    isUndead(battle, request.target) ||
                    !hasSide(self) ||
                    !hasRange(self) ||
                    !hasOccupancy(self)
                ) {
                    return { state: battle, value: pending };
                }

                const host = ref(self);
                const after = setHook(vitality.lossCommitted, {
                    id,
                    priority: 0,
                    accepts: (_battle, context) =>
                        context.request === request && context.received === received,
                    invoke(battle) {
                        battle = update(battle, host, removeHook(vitality.lossCommitted, id));
                        const current = host.get(battle)!;
                        const power = vitality.resolveMaxHp(
                            current.definition.vitality,
                            current.vitality,
                        );
                        battle = vitality.increaseHp(battle, host, power * talent.heal).state;
                        const caster = host.get(battle);
                        if (caster?.lifecycle !== "ACTIVE") {
                            return { state: battle, value: undefined };
                        }

                        const targets = enemies(battle, caster).map(ref).toArray();
                        const initial = {
                            source: host,
                            scopes: [],
                            enabled: true,
                            durable: false,
                            resistable: true,
                        };
                        battle = install(battle, host, frozenForAlly, {
                            ...initial,
                            expiration: duration(talent.selfTicks),
                        }).state;

                        for (const target of targets) {
                            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                                break;
                            }
                            if (target.get(battle)?.lifecycle === "ACTIVE") {
                                battle = install(battle, target, frozenForEnemy, {
                                    ...initial,
                                    expiration: duration(talent.enemyTicks),
                                }).state;
                            }
                        }

                        return { state: battle, value: undefined };
                    },
                });
                battle = update(
                    battle,
                    host,
                    compose(removeHook(vitality.lossCommitting, id), after),
                );
                const limit = vitality.resolveMaxMinusHp(self.definition.vitality, self.vitality);

                return {
                    state: battle,
                    value: {
                        hp: 1,
                        minusHp:
                            limit > 0
                                ? Math.min(pending.minusHp, Math.max(0, limit - 1))
                                : pending.minusHp,
                    },
                };
            },
        });
}
