import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import {
    allowsEnable,
    containsDefinition,
    forHost,
    ref,
    removeMatching,
    removeAdmissionRestriction,
    setAdmissionRestriction,
    removeEnableRestriction,
    setEnableRestriction,
    type Definition,
    type Effect,
} from "../../effect/index.js";
import { available } from "../../lifetime/index.js";
import type { Unit } from "../../unit/unit.js";

export type ImmunityDefinition = Definition<object, Unit>;

export type AntiDefinition = Definition<object, Unit>;

function matchesAny(mechanisms: readonly string[]) {
    return (definition: Effect["definition"]) =>
        mechanisms.some((mechanism) => containsDefinition(definition, mechanism));
}

export function hasImmunity(
    battle: BattleState,
    host: Ref<Unit>,
    provider: Pick<Definition<object, Unit>, "id">,
): boolean {
    return hasEffectiveEffect(battle, host, provider);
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

export function immunity(id: string, mechanisms: readonly string[]): ImmunityDefinition {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) => setImmunity(battle, self, mechanisms),
        onDisable: removeImmunity,
    };
}

export function purify(
    battle: BattleState,
    host: Ref<Unit>,
    matches: (effect: Effect) => boolean,
    continuing: (battle: BattleState) => boolean,
): BattleState {
    return removeMatching(battle, host, matches, "PURIFIED", continuing);
}

export function anti(id: string, mechanisms: readonly string[]): AntiDefinition {
    const matches = matchesAny(mechanisms);

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const reference = ref(self);
            battle = setAdmissionRestriction(battle, self.ref.host, {
                id: `@effect/${self.id}/anti`,
                group: null,
                value: { allows: (_battle, { definition }) => !matches(definition) },
            });

            return purify(
                battle,
                self.ref.host,
                (effect) => matches(effect.definition),
                (current) => {
                    const provider = reference.get(current);

                    return provider !== undefined && isEffectiveEffect(current, provider);
                },
            );
        },
        onDisable: (battle, self) =>
            removeAdmissionRestriction(battle, self.ref.host, `@effect/${self.id}/anti`),
    };
}

export function isEffectiveEffect(battle: BattleState, effect: Effect): boolean {
    return (
        effect.lifecycle === "ACTIVE" &&
        available(battle, ref(effect)) &&
        (effect.componentOf === null || effect.componentOf.get(battle)?.lifecycle === "ACTIVE") &&
        allowsEnable(battle, { self: effect })
    );
}

export function hasEffectiveEffect(
    battle: BattleState,
    host: Ref<Unit>,
    definition: Pick<Effect["definition"], "id">,
): boolean {
    return forHost(battle, host).some(
        (effect) => effect.definition.id === definition.id && isEffectiveEffect(battle, effect),
    );
}
