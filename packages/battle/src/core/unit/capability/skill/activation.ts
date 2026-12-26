import { createRef, type Identity, type Ref } from "../../../common/ref.js";
import type { Config, Lifetime } from "../../../lifetime/index.js";
import type { State as BattleState } from "../../../battle/state.js";
import type { Unit } from "../../unit.js";
import type { Skill as SkillCapability } from "./capability.js";
import type { ActivationRestriction } from "./restriction.js";
import type { Skill } from "./skill.js";
import type { SkillCallback } from "./definition.js";
import type { Definition as DurationDefinition, State as DurationState } from "./duration.js";
import type { Id as ActionId } from "../action/definition.js";
import { config } from "./operations.js";

export type Operation = "STOP" | "RETRIGGER";

export type Trigger = "MANUAL" | "AUTO" | "PASSIVE" | "CONTENT";

export type End =
    { readonly type: "FINISHED" } | { readonly type: "CANCELLED"; readonly reason: string };

export interface Initial<A extends object = object> {
    readonly state: A;
    readonly duration: DurationDefinition;
}

export interface Resume<A extends object = object> {
    readonly elapsedTicks: number;
    readonly remainingTicks: number;
    readonly state: A;
}

export interface Parameters {
    readonly cost: number;
}

export type ActivationCallback<S extends object, A extends object, H extends object> = (
    battle: BattleState,
    host: Ref<Unit & SkillCapability & H>,
    self: Activation<A>,
    skill: Ref<Skill<S, A>>,
) => BattleState;

export interface Definition<
    S extends object = object,
    A extends object = object,
    H extends object = object,
> {
    readonly trigger: Trigger;
    readonly startup: ActionId | null;
    readonly ignoreRestrictions: readonly ActivationRestriction[];
    readonly initialize: SkillCallback<S, A, H, Initial<A>>;
    readonly accepts?: SkillCallback<S, A, H, boolean>;
    readonly onStart?: ActivationCallback<S, A, H>;
    readonly onResume?: ActivationCallback<S, A, H>;
    readonly onTick?: ActivationCallback<S, A, H>;
    readonly operations?: Readonly<Partial<Record<Operation, ActivationCallback<S, A, H>>>>;
    readonly onEnd?: (
        battle: BattleState,
        host: Ref<Unit & SkillCapability & H>,
        self: Activation<A>,
        skill: Ref<Skill<S, A>>,
        end: End,
    ) => BattleState;
}

export interface Activation<A extends object = object> extends Lifetime<{
    readonly host: Ref<Unit & SkillCapability>;
}> {
    readonly config: Config<Activation, End>;
    readonly startedAtTick: number;
    readonly cost: number;
    readonly lifecycle: "ACTIVE" | "ENDING";
    readonly duration: DurationState;
    readonly state: A;
}

export type ActivationRef = Ref<Activation>;

export function create<A extends object>(
    host: Ref<Unit & SkillCapability>,
    startedAtTick: number,
    cost: number,
    duration: DurationState,
    state: A,
): Activation<A> {
    return {
        ref: createRef<Activation>({ host }, get),
        config,
        startedAtTick,
        cost,
        lifecycle: "ACTIVE",
        duration,
        state,
    };
}

function get(this: object, battle: BattleState): Activation | undefined {
    const { host } = this as Identity<Activation>;
    const activation = host.get(battle)?.skill.activation;

    return activation?.ref === this ? activation : undefined;
}
