import type { State as BattleState } from "../battle/state.js";
import { assertPositiveSafeInteger } from "../common/assert.js";
import type { Lifetime } from "../lifetime/index.js";
import type { Ref } from "../common/ref.js";
import type { Unit } from "../unit/unit.js";
import type { Effect, StackEffect, StackInitial } from "./effect.js";
import { refreshTime, remainingTime, validate, type Expiration } from "./expiration.js";

export type Group = {
    readonly id: string;
    readonly partition?: (battle: BattleState, source: Ref<Unit> | null) => Ref<Lifetime> | null;
} & (
    | { readonly type: "DEFAULT"; readonly priority: number }
    | { readonly type: "UNIQUE" | "EXTEND" | "EXTEND_TIME" }
    | {
          readonly type: "STACK";
          readonly merge: (current: number, incoming: number) => number;
          readonly maxCount: number | null;
          readonly maxEffectiveCount: number | null;
          readonly refreshAtMax: boolean;
          readonly expirationPolicy: "END" | "DECAY";
      }
);

export function compareGroupPriority(a: Effect, b: Effect): number {
    return a.groupPriority - b.groupPriority || b.id - a.id;
}

export function assertCompatible(existing: Group, incoming: Group): void {
    if (
        existing.type !== incoming.type ||
        (existing.type === "STACK" &&
            incoming.type === "STACK" &&
            existing.expirationPolicy !== incoming.expirationPolicy)
    ) {
        throw new TypeError(`incompatible policies for effect group ${incoming.id}`);
    }
}

export function validateExpiration(
    group: Group | null,
    expiration: Expiration,
    resistable: boolean,
): void {
    validate(expiration);

    if (typeof resistable !== "boolean") {
        throw new TypeError("effect resistable must be a boolean");
    }
    if (resistable && expiration.type === "DEADLINE") {
        throw new TypeError("resistable effects cannot use a deadline");
    }

    if (
        group?.type === "STACK" &&
        group.expirationPolicy === "DECAY" &&
        expiration.type === "DEADLINE"
    ) {
        throw new TypeError("decaying stack effects cannot use a deadline");
    }
}

export function limitStack(count: number, maximum: number | null): number {
    return maximum === null ? count : Math.min(count, maximum);
}

export function initialStackCount(
    group: Group | null,
    count: number | undefined,
): number | undefined {
    if (group?.type !== "STACK") {
        if (count !== undefined) {
            throw new TypeError("only STACK effects accept a stack count");
        }

        return undefined;
    }

    assertPositiveSafeInteger(count, "effect stack count");

    if (typeof group.merge !== "function") {
        throw new TypeError("STACK effects require a merge function");
    }
    if (group.maxCount !== null) {
        assertPositiveSafeInteger(group.maxCount, "effect stack limit");
    }

    return limitStack(count, group.maxCount);
}

export function mergeStack(self: StackEffect, incoming: StackInitial, tick: number): StackEffect {
    const policy = self.definition.group;
    const merged = policy.merge(self.stackCount, incoming.stackCount);
    assertPositiveSafeInteger(merged, "merged effect stack count");
    const stackCount = limitStack(merged, policy.maxCount);
    const refreshAtMax =
        policy.refreshAtMax && stackCount === self.stackCount && stackCount === policy.maxCount;
    const expiration =
        stackCount > self.stackCount || refreshAtMax
            ? refreshTime(self.expiration, remainingTime(incoming.expiration, tick), tick)
            : self.expiration;

    return stackCount === self.stackCount && expiration === self.expiration
        ? self
        : { ...self, stackCount, expiration };
}
