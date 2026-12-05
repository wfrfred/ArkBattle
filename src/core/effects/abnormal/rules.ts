import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import {
    allowsEnable,
    containsDefinition,
    forHost,
    ref,
    remove,
    removeAdmissionRestriction,
    setAdmissionRestriction,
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

export function clear(
    battle: BattleState,
    host: Ref<Unit>,
    matches: (effect: Effect) => boolean,
    continuing: (battle: BattleState) => boolean,
): BattleState {
    const priority = (effect: Effect) =>
        effect.definition.group?.type === "DEFAULT" ? effect.definition.group.priority : 0;
    // A disabled winner can still occupy its DEFAULT group. Remove weaker
    // matching candidates before stronger ones to avoid briefly enabling them.
    const candidates = [...forHost(battle, host)]
        .filter((effect) => effect.componentOf === null && matches(effect))
        .sort((a, b) => priority(a) - priority(b) || b.id - a.id)
        .map(ref);

    for (const reference of candidates) {
        if (!continuing(battle)) {
            break;
        }

        const effect = reference.get(battle);
        if (
            effect !== undefined &&
            effect.lifecycle !== "ENDING" &&
            effect.componentOf === null &&
            matches(effect)
        ) {
            battle = remove(battle, reference, "PURIFIED");
        }
    }

    return battle;
}

function matchesAny(mechanisms: readonly string[]) {
    return (definition: Effect["definition"]) =>
        mechanisms.some((mechanism) => containsDefinition(definition, mechanism));
}

export function anti(id: string, mechanisms: readonly string[]): Definition<object, Unit> {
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

            return clear(
                battle,
                self.ref.host,
                (effect) => matches(effect.definition),
                (current) => {
                    const provider = reference.get(current);

                    return (
                        provider?.lifecycle === "ACTIVE" &&
                        available(current, reference) &&
                        (provider.componentOf === null ||
                            provider.componentOf.get(current)?.lifecycle === "ACTIVE") &&
                        allowsEnable(current, { self: provider })
                    );
                },
            );
        },
        onDisable: (battle, self) =>
            removeAdmissionRestriction(battle, self.ref.host, `@effect/${self.id}/anti`),
    };
}

export function hasActiveEffect(
    battle: BattleState,
    host: Ref<Unit>,
    definition: Effect["definition"],
): boolean {
    return forHost(battle, host).some(
        (effect) => effect.lifecycle === "ACTIVE" && effect.definition === definition,
    );
}
