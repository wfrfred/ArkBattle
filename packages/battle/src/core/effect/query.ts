import type { State as BattleState } from "../battle/state.js";
import type { Ref } from "../common/ref.js";
import type { Query } from "../common/query.js";
import { available, type Lifetime } from "../lifetime/index.js";
import { ref, type Effect, type StackEffect } from "./effect.js";
import type { Definition, StackDefinition } from "./definition.js";
import { compareGroupPriority } from "./group.js";
import { allowsEnable } from "./rules.js";

export function get<S extends object, H extends Lifetime | null>(
    battle: BattleState,
    reference: Ref<Effect>,
    definition: StackDefinition<S, H>,
): StackEffect<S, H> | undefined;
export function get<S extends object, H extends Lifetime | null>(
    battle: BattleState,
    reference: Ref<Effect>,
    definition: Definition<S, H>,
): Effect<S, H> | undefined;
export function get(
    battle: BattleState,
    reference: Ref<Effect>,
    definition: Effect["definition"],
): Effect | undefined {
    const self = reference.get(battle);

    return self?.definition === definition ? self : undefined;
}

export function all(battle: BattleState): Query<Effect> {
    return battle.effects.values();
}

export function forHost(battle: BattleState, host: Ref<Lifetime> | null): Query<Effect> {
    return battle.effects.forHost(host);
}

export function componentsOf(battle: BattleState, parent: Ref<Effect>): Query<Effect> {
    return forHost(battle, parent.host).filter((effect) => effect.componentOf === parent);
}

export function isInstalling(battle: BattleState, reference: Ref<Effect>): boolean {
    return reference.get(battle)?.lifecycle === "INSTALLING" && available(battle, reference);
}

export function structurallyEligible(battle: BattleState, self: Effect): boolean {
    return (
        self.componentOf === null ||
        (self.componentOf.get(battle)?.lifecycle === "ACTIVE" &&
            available(battle, self.componentOf))
    );
}

export function forGroup(
    battle: BattleState,
    host: Ref<Lifetime> | null,
    id: string,
    partition: Effect["partition"],
): Query<Effect> {
    return forHost(battle, host).filter(
        (effect) =>
            effect.lifecycle !== "ENDING" &&
            effect.definition.group?.id === id &&
            effect.partition === partition,
    );
}

export function wins(battle: BattleState, self: Effect): boolean {
    const group = self.definition.group;
    if (group?.type !== "DEFAULT") {
        return true;
    }

    if (self.lifecycle === "INSTALLING") {
        return false;
    }

    return !forGroup(battle, self.ref.host, group.id, self.partition).some(
        (other) =>
            other.lifecycle !== "INSTALLING" &&
            compareGroupPriority(other, self) > 0 &&
            structurallyEligible(battle, other),
    );
}

export function canActivate(battle: BattleState, self: Effect): boolean {
    return (
        self.enabled &&
        available(battle, ref(self)) &&
        structurallyEligible(battle, self) &&
        wins(battle, self) &&
        allowsEnable(battle, { self }) &&
        ((self.definition as Definition).canEnable?.(battle, self) ?? true)
    );
}

export function hasStack<S extends object, H extends Lifetime | null>(
    self: Effect<S, H>,
): self is StackEffect<S, H> {
    return "stackCount" in self;
}

export function stacks(self: StackEffect): number {
    const maximum = self.definition.group.maxEffectiveCount;

    return maximum === null ? self.stackCount : Math.min(self.stackCount, maximum);
}
