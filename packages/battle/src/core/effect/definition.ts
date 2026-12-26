import type { State as BattleState } from "../battle/state.js";
import type { Lifetime } from "../lifetime/index.js";
import type { Effect, StackEffect } from "./effect.js";
import type { Expiration } from "./expiration.js";
import type { Group } from "./group.js";

export type Callback<Self> = (battle: BattleState, self: Self) => BattleState;

export interface BaseDefinition<
    S extends object = object,
    H extends Lifetime | null = Lifetime | null,
    Self extends Effect<S, H> = Effect<S, H>,
> {
    readonly id: string;
    readonly initialize: (battle: BattleState) => S;
    readonly group: Group | null;
    readonly canEnable?: (battle: BattleState, self: Self) => boolean;
    readonly onInstall?: Callback<Self>;
    readonly onEnable?: Callback<Self>;
    readonly onDisable?: Callback<Self>;
    readonly onTick?: (battle: BattleState, self: Self, previous: Expiration) => BattleState;
    readonly onEnd?: (battle: BattleState, self: Self, reason: string) => BattleState;
}

export interface Definition<
    S extends object = object,
    H extends Lifetime | null = Lifetime | null,
    Self extends Effect<S, H> = Effect<S, H>,
> extends BaseDefinition<S, H, Self> {
    readonly group: Exclude<Group, { readonly type: "STACK" }> | null;
}

export interface StackDefinition<
    S extends object = object,
    H extends Lifetime | null = Lifetime | null,
    Self extends StackEffect<S, H> = StackEffect<S, H>,
> extends BaseDefinition<S, H, Self> {
    readonly group: Extract<Group, { readonly type: "STACK" }>;
    readonly onStackChange?: (battle: BattleState, self: Self, previous: number) => BattleState;
}

export type CompositeDefinition<D extends Effect["definition"] = Effect["definition"]> = D & {
    readonly components: readonly Effect["definition"][];
};

type CompatibleComponent<H extends Lifetime | null, C> =
    C extends Definition<infer S, H> ? Definition<S, H> : never;

type CompatibleComponents<H extends Lifetime | null, C extends readonly Effect["definition"][]> = {
    readonly [I in keyof C]: CompatibleComponent<H, C[I]>;
};

export function composeEffect<
    S extends object,
    H extends Lifetime | null,
    const C extends readonly Effect["definition"][],
>(
    definition: StackDefinition<S, H>,
    components: C & NoInfer<CompatibleComponents<H, C>>,
): CompositeDefinition<StackDefinition<S, H>>;
export function composeEffect<
    S extends object,
    H extends Lifetime | null,
    const C extends readonly Effect["definition"][],
>(
    definition: Definition<S, H>,
    components: C & NoInfer<CompatibleComponents<H, C>>,
): CompositeDefinition<Definition<S, H>>;
export function composeEffect(
    definition: Effect["definition"],
    components: readonly Effect["definition"][],
): CompositeDefinition {
    if (isComposite(definition)) {
        throw new TypeError("nested effect composition is not supported");
    }

    const result = { ...definition, components: [...components] };
    validateComposition(result);

    return result;
}

export function validateComponent(definition: Effect["definition"]): void {
    if (isComposite(definition)) {
        throw new TypeError("nested effect composition is not supported");
    }
    if (definition.group !== null && definition.group.type !== "DEFAULT") {
        throw new TypeError("effect components must have no group or a DEFAULT group");
    }
}

export function validateComposition(definition: Effect["definition"]): void {
    if (isComposite(definition)) {
        for (const component of definition.components) {
            validateComponent(component);
        }
    }
}

export function isComposite(definition: Effect["definition"]): definition is CompositeDefinition {
    return "components" in definition;
}

export function containsDefinition(definition: Effect["definition"], id: string): boolean {
    return (
        definition.id === id ||
        (isComposite(definition) && definition.components.some((component) => component.id === id))
    );
}
