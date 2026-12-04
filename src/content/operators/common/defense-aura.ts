import type { State as BattleState } from "../../../core/battle/index.js";
import * as observers from "../../../core/battle/unit-hook.js";
import type { Modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import {
    install,
    ref as effectRef,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../core/effect/index.js";
import { hasClassification } from "../../../core/unit/capability/classification/index.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../core/unit/index.js";

type Target = Unit & vitality.Vitality;

export interface Aura {
    readonly children: ReadonlyMap<Ref<Target>, Ref<Effect>>;
}

export function defenseAura(
    id: string,
    childId: string,
    group: Definition["group"],
    modifiers: readonly Modifier[],
    eligible: (battle: BattleState, source: Unit, target: Target) => boolean,
): Definition<Aura, Unit> {
    const child: Definition<object, Target> = {
        id: childId,
        group,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value(state, target) {
                        const source = self.source?.get(state);

                        return source !== undefined && eligible(state, source, target)
                            ? modifiers
                            : [];
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };

    function refresh(
        battle: BattleState,
        identity: Ref<Effect<Aura, Unit>>,
        candidate: Ref<Target>,
    ): BattleState {
        const self = identity.get(battle);
        if (self?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const source = self.ref.host.get(battle)!;
        const target = candidate.get(battle);
        const existing = self.state.children.get(candidate);
        if (target !== undefined && eligible(battle, source, target)) {
            if (existing?.get(battle) !== undefined) {
                return battle;
            }

            const result = install(battle, candidate, child, {
                source: self.ref.host,
                scopes: [identity],
                resistable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = result.state;

            if (result.value === null) {
                return battle;
            }

            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return remove(battle, result.value);
            }

            return setState(battle, identity, {
                children: new Map(current.state.children).set(candidate, result.value),
            });
        }

        if (existing === undefined) {
            return battle;
        }

        const children = new Map(self.state.children);
        children.delete(candidate);
        battle = setState(battle, identity, { children });

        return remove(battle, existing);
    }

    function refreshAll(battle: BattleState, self: Effect<Aura, Unit>): BattleState {
        const identity = effectRef(self);
        const candidates = new Set(self.state.children.keys());

        for (const target of all(battle)
            .filter(hasClassification)
            .filter((target) => target.definition.classification.side === "ALLY")
            .filter(vitality.hasVitality)) {
            candidates.add(ref(target));
        }
        for (const candidate of candidates) {
            battle = refresh(battle, identity, candidate);
        }

        return battle;
    }

    return {
        id,
        group: null,
        initialize: () => ({ children: new Map() }),
        onEnable(battle, self) {
            const identity = effectRef(self);
            battle = observers.setHook(battle, observers.entered, {
                id: `${id}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({
                    state: vitality.hasVitality(target)
                        ? refresh(state, identity, ref(target))
                        : state,
                    value: undefined,
                }),
            });

            return refreshAll(battle, self);
        },
        onTick: refreshAll,
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `${id}/${self.id}`);
            battle = setState(battle, effectRef(self), { children: new Map() });

            for (const child of self.state.children.values()) {
                battle = remove(battle, child);
            }

            return battle;
        },
    };
}
