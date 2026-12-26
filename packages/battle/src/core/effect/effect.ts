import type { Unit } from "../unit/unit.js";
import type { State as BattleState } from "../battle/state.js";
import type { BaseDefinition, StackDefinition } from "./definition.js";
import type { EraseCallbacks } from "../common/callback.js";
import { createRef, type Ref } from "../common/ref.js";
import type { Config, Lifetime } from "../lifetime/index.js";
import type { Expiration } from "./expiration.js";

export type Id = number;

export type Lifecycle = "INSTALLING" | "INACTIVE" | "ACTIVE" | "ENDING";

export type HostRef<H extends Lifetime | null = Lifetime | null> =
    Ref<Extract<H, Lifetime>> | Extract<H, null>;

export interface Effect<
    S extends object = object,
    H extends Lifetime | null = Lifetime | null,
> extends Lifetime<{ readonly host: HostRef<H> }> {
    readonly config: Config<Effect, string>;
    readonly id: Id;
    readonly definition: EraseCallbacks<BaseDefinition<S, H>>;
    readonly state: S;
    readonly source: Ref<Unit> | null;
    readonly componentOf: Ref<Effect> | null;
    readonly resistable: boolean;
    readonly durable: boolean;
    readonly partition: Ref<Lifetime> | null | "SHARED";
    readonly groupPriority: number;
    readonly expiration: Expiration;
    readonly enabled: boolean;
    readonly lifecycle: Lifecycle;
}

export interface StackEffect<
    S extends object = object,
    H extends Lifetime | null = Lifetime | null,
> extends Effect<S, H> {
    readonly definition: EraseCallbacks<StackDefinition<S, H>>;
    readonly stackCount: number;
}

interface BaseInitial {
    readonly source: Ref<Unit> | null;
    readonly resistable: boolean;
    readonly durable: boolean;
    readonly scopes: readonly Ref<Lifetime>[];
    readonly expiration: Expiration;
    readonly enabled: boolean;
}

export interface Initial extends BaseInitial {
    readonly stackCount?: never;
}

export interface StackInitial extends BaseInitial {
    readonly stackCount: number;
}

export { ref } from "../common/ref.js";

export function createEffectRef(host: HostRef): Ref<Effect> {
    return createRef<Effect>({ host }, getEffect);
}

function getEffect(this: object, battle: BattleState): Effect | undefined {
    return battle.effects.get(this as Ref<Effect>);
}
