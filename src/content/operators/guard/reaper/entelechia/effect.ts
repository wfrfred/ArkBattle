import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { entered, type Unit } from "../../../../../core/unit/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";

export const permanent = {
    expiration: { type: "INFINITE" },
    scopes: [],
    enabled: true,
    resistable: false,
    durable: false,
} as const;

export function passive(definition: effects.Definition<object, Unit & Vitality>) {
    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasVitality(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: effects.install(battle, host, definition, { ...permanent, source: host })
                    .state,
                value: undefined,
            };
        },
    });
}

export const sourceMark: effects.Definition<object, Unit> = {
    id: "entelechia/source-mark",
    group: null,
    initialize: () => ({}),
};

export const candleMark: effects.Definition<object, Unit> = {
    id: "heartcandle/mark",
    group: null,
    initialize: () => ({}),
};

export function marked(
    battle: BattleState,
    host: Ref<Unit>,
    mark: effects.Definition<object, Unit>,
) {
    return effects
        .forHost(battle, host)
        .some((effect) => effect.definition === mark && effect.lifecycle === "ACTIVE");
}
