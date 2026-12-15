import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import {
    receiving,
    targetKilled,
    type ReceivingHook,
} from "../../../../../core/battle/resource/hp/decrease.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    barrier,
    setBarrierAmount,
    type BarrierEffect,
} from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import {
    hasVitality,
    living,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const shield = barrier(0, false, -1000);

function replenish(battle: BattleState, pool: Ref<BarrierEffect>, ratio: number, limit: number) {
    const owner = pool.host.get(battle);
    const current = pool.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || current === undefined) {
        return battle;
    }

    const maxHp = resolveMaxHp(owner.definition.vitality, owner.vitality);
    const cap = maxHp * limit;

    return current.state.amount >= cap
        ? battle
        : setBarrierAmount(battle, pool, Math.min(cap, current.state.amount + maxHp * ratio));
}

export function grant(
    battle: BattleState,
    host: Ref<Unit & Vitality>,
    ratio: number,
    limit: number,
) {
    const effect = effects
        .forHost(battle, host)
        .find((candidate) => candidate.definition === shield);
    const pool = effect === undefined ? undefined : effects.get(battle, ref(effect), shield);

    return pool === undefined ? battle : replenish(battle, ref(pool), ratio, limit);
}

function thorns(
    host: Ref<Unit & Offense & Vitality>,
    pool: Ref<BarrierEffect>,
    scale: number,
): ReceivingHook {
    return {
        id: "penance/thorns",
        // A counter kill can replenish the pool before its -1000 receiving hook runs.
        priority: 0,
        invoke(battle, context, pending) {
            if (context.type !== "DAMAGE" || context.request.nature === "LOSS") {
                return { state: battle, value: pending };
            }

            const { source, attackHit, applyWay } = context.request;
            const owner = host.get(battle);
            const attacker = source?.get(battle);
            const current = pool.get(battle);
            if (
                current?.lifecycle !== "ACTIVE" ||
                current.state.amount <= 0 ||
                owner === undefined ||
                !living(owner) ||
                attacker === undefined ||
                !living(attacker) ||
                !side("ENEMY")(attacker)
            ) {
                return { state: battle, value: pending };
            }

            const request = damage.createRequest({
                source: host,
                target: ref(attacker),
                applyWay,
                attackHit,
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, owner), multiplier: scale },
                },
            });

            return { state: damage.deal(battle, request).state, value: pending };
        },
    };
}

export function hooks(
    talent: Parameters["barrier"],
    reflectScale: number | null,
    skillScale: number,
): Hooks {
    return Hooks.empty().set(entered, {
        id: "penance/law-guardian",
        priority: 0,
        invoke(battle, self) {
            if (!hasVitality(self) || !hasSkill(self) || !hasOffense(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const installed = effects.install(battle, host, shield, {
                source: host,
                scopes: [],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = installed.state;
            const effect =
                installed.value === null ? undefined : effects.get(battle, installed.value, shield);
            if (effect === undefined || host.get(battle)?.lifecycle !== "ACTIVE") {
                return { state: battle, value: undefined };
            }

            const pool = ref(effect);
            battle = replenish(battle, pool, talent.initial, talent.limit);

            if (talent.perKill > 0) {
                battle = update(
                    battle,
                    host,
                    setHook(targetKilled, {
                        id: "penance/kill-barrier",
                        priority: 0,
                        invoke(battle) {
                            const active = host.get(battle)?.skill.activation;
                            const ratio =
                                talent.perKill * (active?.lifecycle === "ACTIVE" ? skillScale : 1);

                            return {
                                state: replenish(battle, pool, ratio, talent.limit),
                                value: undefined,
                            };
                        },
                    }),
                );
            }
            if (reflectScale !== null) {
                battle = update(battle, host, setHook(receiving, thorns(host, pool, reflectScale)));
            }

            return { state: battle, value: undefined };
        },
    });
}
