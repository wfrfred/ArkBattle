import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import type { Projectile } from "../../../../core/projectile/index.js";
import { entered, type Unit } from "../../../../core/unit/index.js";

interface Gate {
    readonly pending: readonly Ref<Projectile>[];
}

const definition: effects.Definition<Gate, Unit> = {
    id: "loopshooter/return-gate",
    group: null,
    initialize: () => ({ pending: [] }),
};

function current(battle: BattleState, host: Ref<Unit>) {
    const effect = effects.forHost(battle, host).find((effect) => effect.definition === definition);

    return effect === undefined ? undefined : effects.get(battle, ref(effect), definition);
}

export function available(battle: BattleState, host: Ref<Unit>): boolean {
    return current(battle, host)?.state.pending.length === 0;
}

export function register(battle: BattleState, host: Ref<Unit>, shot: Ref<Projectile>) {
    const gate = current(battle, host);

    return gate === undefined || shot.get(battle)?.lifecycle !== "ACTIVE"
        ? battle
        : effects.setState(battle, ref(gate), { pending: [...gate.state.pending, shot] });
}

export function release(battle: BattleState, host: Ref<Unit>, shot: Ref<Projectile>) {
    const gate = current(battle, host);

    return !gate?.state.pending.includes(shot)
        ? battle
        : effects.setState(battle, ref(gate), {
              pending: gate.state.pending.filter((pending) => pending !== shot),
          });
}

export function hooks(): Hooks {
    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);

            return {
                state: effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: true,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
