import type { State as BattleState } from "../battle/state.js";
import type { Ref } from "../common/ref.js";
import {
    allowsEnable,
    containsDefinition,
    forHost,
    ref,
    remove,
    removeAdmissionRestriction,
    setAdmissionRestriction,
    type Definition,
    type Effect,
} from "../effect/index.js";
import { available } from "../lifetime/index.js";
import type { Unit } from "../unit/unit.js";
import { c2eCold, e2cCold, c2eFrozen, e2cFrozen, stun, tremble } from "./control.js";
import { immunity } from "./immunity/ordinary.js";
import { levitate } from "./levitate.js";

export { hasImmunity } from "./immunity/ordinary.js";

export { coldImmunity, frozenImmunity } from "./control/cold.js";

function clear(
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

function anti(id: string, mechanisms: readonly string[]): Definition<object, Unit> {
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

const coldMechanisms = [c2eCold.id, e2cCold.id];
const frozenMechanisms = [c2eFrozen.id, e2cFrozen.id];

export const stunImmunity = immunity("immunity/stun", [stun.id]);

export const trembleImmunity = immunity("immunity/tremble", [tremble.id]);

export const levitateImmunity = immunity("immunity/levitate", [levitate.id]);

export const stunAnti = anti("anti/stun", [stun.id]);

export const coldAnti = anti("anti/cold", coldMechanisms);

export const frozenAnti = anti("anti/frozen", frozenMechanisms);

export const levitateAnti = anti("anti/levitate", [levitate.id]);

export const stunPurification: Definition<object, Unit> = {
    id: "purification/stun",
    group: null,
    initialize: () => ({}),
    onInstall: (battle, self) =>
        clear(
            battle,
            self.ref.host,
            (effect) => containsDefinition(effect.definition, stun.id),
            () => true,
        ),
};

export const resistablePurification: Definition<object, Unit> = {
    id: "purification/status-resistable",
    group: null,
    initialize: () => ({}),
    onInstall: (battle, self) =>
        clear(
            battle,
            self.ref.host,
            (effect) => effect.resistable,
            () => true,
        ),
};

// The explicit purification program and the persistent admission denial are
// different mechanisms; the latter does not clear existing instances.
export const resistableAnti: Definition<object, Unit> = {
    id: "anti/status-resistable",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        setAdmissionRestriction(battle, self.ref.host, {
            id: `@effect/${self.id}/anti-resistable`,
            group: null,
            value: { allows: (_battle, { resistable }) => !resistable },
        }),
    onDisable: (battle, self) =>
        removeAdmissionRestriction(battle, self.ref.host, `@effect/${self.id}/anti-resistable`),
};
