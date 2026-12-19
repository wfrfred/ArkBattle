import type { State as BattleState } from "../battle/state.js";
import type { Unit } from "./unit.js";

export type Settlement = (battle: BattleState) => BattleState;

export interface Applied<U extends Unit> {
    readonly next: U;
    readonly settlements: readonly Settlement[];
    readonly relocation?: boolean;
}

export type Change<in C extends Unit> = <U extends C>(self: U) => Applied<U>;

export type Transformation<C extends Unit> = <U extends C>(self: U) => U;

export function createChange<C extends Unit>(
    transform: Transformation<C>,
    settle?: (battle: BattleState, previous: C) => BattleState,
): Change<C> {
    return (self) => {
        const next = transform(self);

        return {
            next,
            settlements:
                next === self || settle === undefined ? [] : [(battle) => settle(battle, self)],
        };
    };
}

export function asRelocation<C extends Unit>(change: Change<C>): Change<C> {
    return (self) => ({ ...change(self), relocation: true });
}

// Inferring through contravariant Change parameters preserves each Change's host requirement.
type Requirements<C extends readonly Change<never>[]> =
    C[number] extends Change<infer U> ? U : never;

export function compose<const C extends readonly [Change<never>, ...Change<never>[]]>(
    ...changes: C
): Change<Requirements<C>> {
    return (self) => {
        let next = self;
        let relocation = false;
        const settlements: Settlement[] = [];

        for (const change of changes) {
            const applied = (change as Change<Requirements<C>>)(next);
            next = applied.next;
            relocation ||= applied.relocation === true;
            settlements.push(...applied.settlements);
        }

        return { next, settlements, relocation };
    };
}

export function optional<C extends Unit>(
    has: <U extends Unit>(self: U) => self is U & C,
    change: Change<C>,
): Change<Unit> {
    return (self) => (has(self) ? change(self) : { next: self, settlements: [] });
}
