import type { Ref } from "../common/ref.js";
import { replaceIn } from "../common/object.js";
import type { State as BattleState, Result } from "../battle/state.js";
import { isAvailable, type Config, type Lifetime, type Node, type Settlement } from "./lifetime.js";

export function register(
    battle: BattleState,
    ref: Ref<Lifetime>,
    scopes: readonly Ref<Lifetime>[],
): BattleState {
    const nodes = battle.lifetime.nodes;
    if (nodes.has(ref)) {
        throw new TypeError("duplicate lifetime node");
    }

    const dependencies = [...new Set(scopes)];
    if (dependencies.length !== 0 && configOf(ref.get(battle)!).end.dependencyEnd === null) {
        throw new TypeError("this lifetime cannot depend on another lifetime");
    }
    if (!dependencies.every((dependency) => isAvailable(nodes, dependency))) {
        throw new TypeError("lifetime dependencies must be available");
    }

    const next = new Map(nodes);
    next.set(ref, { dependencies, dependents: [], ending: null });

    for (const dependency of dependencies) {
        const parent = next.get(dependency)!;
        next.set(dependency, { ...parent, dependents: [...parent.dependents, ref] });
    }

    return replaceIn(battle, ["lifetime", "nodes"], next);
}

export function bind(
    battle: BattleState,
    ref: Ref<Lifetime>,
    dependency: Ref<Lifetime>,
): Result<boolean> {
    const nodes = battle.lifetime.nodes;
    if (!isAvailable(nodes, ref) || !isAvailable(nodes, dependency)) {
        return { state: battle, value: false };
    }

    const node = nodes.get(ref)!;

    if (configOf(ref.get(battle)!).end.dependencyEnd === null) {
        throw new TypeError("this lifetime cannot depend on another lifetime");
    }

    if (node.dependencies.includes(dependency)) {
        return { state: battle, value: true };
    }
    if (wouldCycle(nodes, ref, dependency)) {
        throw new TypeError("lifetime dependencies cannot form a cycle");
    }

    const parent = nodes.get(dependency)!;
    const members = new Set([...parent.dependents, ref]);
    const dependents = [...nodes.keys()].filter((entry) => members.has(entry));
    const next = new Map(nodes);
    next.set(ref, {
        ...node,
        dependencies: [...node.dependencies, dependency],
    });
    next.set(dependency, { ...parent, dependents });

    return { state: replaceIn(battle, ["lifetime", "nodes"], next), value: true };
}

export function unbind(
    battle: BattleState,
    ref: Ref<Lifetime>,
    dependency: Ref<Lifetime>,
): BattleState {
    const nodes = battle.lifetime.nodes;
    if (!isAvailable(nodes, ref) || !isAvailable(nodes, dependency)) {
        return battle;
    }

    const node = nodes.get(ref)!;
    const dependencies = node.dependencies.filter((entry) => entry !== dependency);

    if (dependencies.length === node.dependencies.length) {
        return battle;
    }

    const parent = nodes.get(dependency)!;
    const next = new Map(nodes);
    next.set(ref, { ...node, dependencies });
    next.set(dependency, {
        ...parent,
        dependents: parent.dependents.filter((entry) => entry !== ref),
    });

    return replaceIn(battle, ["lifetime", "nodes"], next);
}

function wouldCycle(
    nodes: ReadonlyMap<Ref<Lifetime>, Node>,
    reference: Ref<Lifetime>,
    dependency: Ref<Lifetime>,
): boolean {
    const remaining = [dependency];
    const visited = new Set<Ref<Lifetime>>();

    while (remaining.length > 0) {
        const current = remaining.pop()!;
        if (current === reference) {
            return true;
        }
        if (!visited.has(current)) {
            visited.add(current);
            remaining.push(...nodes.get(current)!.dependencies);
        }
    }

    return false;
}

function settling(battle: BattleState): boolean {
    return battle.lifetime.endings.length > 0;
}

export function end<T extends Lifetime, E>(
    battle: BattleState,
    reference: Ref<Lifetime & { readonly config: Config<T, E> }>,
    payload: NoInfer<E>,
): BattleState {
    const outer = !settling(battle);
    battle = request(battle, reference, payload);

    return outer ? flushDeferred(drain(battle)) : battle;
}

function configOf(self: Lifetime): Config<Lifetime, unknown> {
    return self.config as Config<Lifetime, unknown>;
}

function request(battle: BattleState, reference: Ref<Lifetime>, end: unknown): BattleState {
    const node = battle.lifetime.nodes.get(reference);
    if (node?.ending !== null) {
        return battle;
    }

    const initial = reference.get(battle)!;
    const nodes = new Map(battle.lifetime.nodes);
    nodes.set(reference, { ...node, ending: { initial, end } });
    battle = replaceIn(battle, ["lifetime"], {
        ...battle.lifetime,
        nodes,
        endings: [...battle.lifetime.endings, reference],
    });
    battle = configOf(initial).end.prepare(battle, reference, initial, end);

    const dependents = battle.lifetime.nodes.get(reference)!.dependents;

    for (const childKey of dependents) {
        if (battle.lifetime.nodes.get(childKey)?.ending === null) {
            const dependent = childKey.get(battle)!;
            battle = request(battle, childKey, configOf(dependent).end.dependencyEnd);
        }
    }

    return battle;
}

function drain(battle: BattleState): BattleState {
    while (battle.lifetime.endings.length > 0) {
        const ready = battle.lifetime.endings.find(
            (identity) => battle.lifetime.nodes.get(identity)!.dependents.length === 0,
        );
        if (ready === undefined) {
            throw new Error("lifetime endings have no ready node");
        }

        const { initial, end } = battle.lifetime.nodes.get(ready)!.ending!;
        battle = configOf(initial).end.finalize(battle, ready, initial, end);
        const next = new Map(battle.lifetime.nodes);
        const node = next.get(ready)!;

        for (const dependency of node.dependencies) {
            const parent = next.get(dependency)!;
            next.set(dependency, {
                ...parent,
                dependents: parent.dependents.filter((entry) => entry !== ready),
            });
        }

        next.delete(ready);
        battle = replaceIn(battle, ["lifetime"], {
            ...battle.lifetime,
            nodes: next,
            endings: battle.lifetime.endings.filter((entry) => entry !== ready),
        });
    }

    return battle;
}

export function defer(battle: BattleState, operation: Settlement): BattleState {
    if (settling(battle) || battle.lifetime.flushing) {
        return replaceIn(
            battle,
            ["lifetime", "deferred"],
            [...battle.lifetime.deferred, operation],
        );
    }

    return operation(battle);
}

function flushDeferred(battle: BattleState): BattleState {
    if (battle.lifetime.flushing || battle.lifetime.deferred.length === 0) {
        return battle;
    }

    battle = replaceIn(battle, ["lifetime", "flushing"], true);

    while (true) {
        const [operation, ...deferred] = battle.lifetime.deferred;
        if (operation === undefined) {
            return replaceIn(battle, ["lifetime", "flushing"], false);
        }

        battle = operation(replaceIn(battle, ["lifetime", "deferred"], deferred));
    }
}
