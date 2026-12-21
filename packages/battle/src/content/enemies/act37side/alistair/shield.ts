import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { barrier } from "../../../../core/effects/protection/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { hasFacing, sign } from "../../../../core/unit/capability/facing/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import type { Mode } from "./parameters.js";
import type { Alistair } from "./unit.js";

const front: effects.Definition<object, Unit> = {
    id: "alistair/front",
    group: null,
    initialize: () => ({}),
};
const id = "alistair/shield";

export function raiseShield(
    battle: BattleState,
    host: Ref<Alistair>,
    { barrier: amount, reduction }: Mode["store"],
) {
    const initial: effects.Initial = {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
    const current = effects.forHost(battle, host).find((effect) => effect.definition.id === id);
    if (current) {
        battle = effects.remove(battle, ref(current), "REPLACED");
    }

    // Shield depletion must not reset the direction of the next activation.
    const previous = effects.forHost(battle, host).find((effect) => effect.definition === front);
    battle = previous
        ? effects.remove(battle, ref(previous), "TURNED")
        : effects.install(battle, host, front, initial).state;
    const directional = receivingEffect(
        id,
        null,
        () => ({ front: !previous }),
        0,
        (state, self, { request, basis }, pending) => {
            const owner = self.ref.host.get(state);
            const source = request.source?.get(state);
            if (
                !owner ||
                !source ||
                !hasFacing(owner) ||
                pending.type !== "NORMAL" ||
                (basis.type !== "PHYSICAL" && basis.type !== "ARTS")
            ) {
                return { state, value: pending };
            }

            const distance = World.toTile(source.position)[0] - World.toTile(owner.position)[0];
            const facing = distance * sign(owner.facing.direction);

            return {
                state,
                value: (self.state.front ? facing > 0 : facing < 0)
                    ? { ...pending, amount: pending.amount * (1 - reduction) }
                    : pending,
            };
        },
    );
    const pool = barrier(amount);
    const protection: typeof pool = {
        ...pool,
        onEnd(state, self, reason) {
            state = pool.onEnd?.(state, self, reason) ?? state;

            return reason === "DEPLETED" ? effects.remove(state, self.componentOf!, reason) : state;
        },
    };

    return effects.install(battle, host, effects.composeEffect(directional, [protection]), initial)
        .state;
}
