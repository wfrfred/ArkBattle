import type { State as BattleState } from "../battle/state.js";
import type { Identified, Ref } from "../common/ref.js";
import type { PersistentMap } from "../common/collection/persistent-map.js";
import { radixMap } from "../common/collection/radix.js";

export interface Lifetime<I extends object = object> extends Identified<I> {
    readonly config: object;
}

export interface Config<T extends Lifetime, E> {
    readonly end: {
        readonly prepare: (battle: BattleState, ref: Ref<T>, initial: T, end: E) => BattleState;
        readonly finalize: (battle: BattleState, ref: Ref<T>, initial: T, end: E) => BattleState;
        readonly dependencyEnd: E | null;
    };
}

export interface Ending {
    readonly initial: Lifetime;
    readonly end: unknown;
}

export interface Node {
    readonly dependencies: readonly Ref<Lifetime>[];
    readonly dependents: readonly Ref<Lifetime>[];
    readonly ending: Ending | null;
}

export type Settlement = (battle: BattleState) => BattleState;

export interface State {
    readonly nodes: PersistentMap<Ref<Lifetime>, Node>;
    readonly endings: readonly Ref<Lifetime>[];
    readonly deferred: readonly Settlement[];
    readonly flushing: boolean;
}

export function initialize(): State {
    return { nodes: radixMap(), endings: [], deferred: [], flushing: false };
}

export function available(battle: BattleState, target: Ref<Lifetime>): boolean {
    return isAvailable(battle.lifetime.nodes, target);
}

export function isAvailable(
    nodes: ReadonlyMap<Ref<Lifetime>, Node>,
    reference: Ref<Lifetime>,
): boolean {
    const node = nodes.get(reference);

    return (
        node?.ending === null &&
        node.dependencies.every((dependency) => isAvailable(nodes, dependency))
    );
}
