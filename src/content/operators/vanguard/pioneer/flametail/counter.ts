import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, setHook, update, type Unit } from "../../../../../core/unit/index.js";

const ready: effects.Definition<object, Unit> = {
    id: "flametail/counter-ready",
    group: { id: "flametail/counter-ready", type: "UNIQUE" },
    initialize: () => ({}),
};

export function counterHooks(): Hooks {
    return Hooks.empty().set(entered, {
        id: ready.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);

            return {
                state: update(
                    battle,
                    host,
                    setHook(damage.completed, {
                        id: ready.id,
                        priority: 0,
                        invoke(battle, { request, outcome }) {
                            if (
                                request.target === host &&
                                outcome.type === "CANCELLED" &&
                                outcome.received.type === "CANCELLED" &&
                                outcome.received.reason === "MISS" &&
                                host.get(battle)?.lifecycle === "ACTIVE"
                            ) {
                                battle = effects.install(battle, host, ready, {
                                    source: host,
                                    scopes: [],
                                    expiration: { type: "INFINITE" },
                                    enabled: true,
                                    resistable: false,
                                    durable: false,
                                }).state;
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                ),
                value: undefined,
            };
        },
    });
}

export function counterReady(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .find((effect) => effect.definition === ready && effect.lifecycle === "ACTIVE");
}

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    attackHit: damage.AttackHit | null,
    scale: number,
) {
    const source = host.get(battle);
    if (source === undefined || !canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        source: host,
        target,
        attackHit,
        applyWay: "MELEE",
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, source), multiplier: scale },
        },
    });

    return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
}

export function attachCounterStrike(
    battle: BattleState,
    source: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    scale: number,
    consumeReady: boolean,
) {
    const definition: effects.Definition<object, Unit & Vitality> = {
        id: "flametail/counter-strike",
        group: null,
        initialize: () => ({}),
        onInstall(battle) {
            const marker = consumeReady ? counterReady(battle, source) : undefined;

            return marker === undefined ? battle : effects.remove(battle, ref(marker), "DEPLETED");
        },
        onTick(battle, self) {
            if (self.expiration.type !== "DEADLINE" || battle.tick < self.expiration.tick) {
                return battle;
            }

            battle = effects.remove(battle, ref(self), "COMPLETED");

            return strike(battle, source, self.ref.host, null, scale);
        },
    };

    return effects.install(battle, target, definition, {
        source,
        scopes: [],
        expiration: { type: "DEADLINE", tick: battle.tick + 6 },
        enabled: true,
        resistable: false,
        durable: false,
    });
}
