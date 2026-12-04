import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import {
    allowsEnable,
    forHost,
    ref,
    removeEnableRestriction,
    setEnableRestriction,
    type Definition,
    type Effect,
} from "../../effect/index.js";
import { available } from "../../lifetime/index.js";
import type { Unit } from "../../unit/unit.js";

export function hasImmunity(
    battle: BattleState,
    host: Ref<Unit>,
    provider: Definition<object, Unit>,
): boolean {
    return forHost(battle, host).some(
        (effect) =>
            effect.definition.id === provider.id &&
            effect.lifecycle === "ACTIVE" &&
            available(battle, ref(effect)) &&
            (effect.componentOf === null ||
                effect.componentOf.get(battle)?.lifecycle === "ACTIVE") &&
            allowsEnable(battle, { self: effect }),
    );
}

export function setImmunity(
    battle: BattleState,
    self: Effect<object, Unit>,
    mechanisms: readonly string[],
): BattleState {
    return setEnableRestriction(battle, self.ref.host, {
        id: `@effect/${self.id}/immunity`,
        group: null,
        value: {
            allows: (_battle, { self: target }) => !mechanisms.includes(target.definition.id),
        },
    });
}

export function removeImmunity(battle: BattleState, self: Effect<object, Unit>): BattleState {
    return removeEnableRestriction(battle, self.ref.host, `@effect/${self.id}/immunity`);
}

export function immunity(id: string, mechanisms: readonly string[]): Definition<object, Unit> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) => setImmunity(battle, self, mechanisms),
        onDisable: removeImmunity,
    };
}
