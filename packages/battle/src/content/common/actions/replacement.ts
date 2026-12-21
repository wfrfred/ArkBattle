import type { Result, State as BattleState } from "../../../core/battle/index.js";
import { ref } from "../../../core/common/ref.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as skills from "../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { canReceiveHp, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import { createPrepared, type Prepared, type ReleaseCallbacks, type State } from "./attack.js";
import type { ActionSlot } from "./timed.js";

/** The activation belongs to the round, not the current skill slot. */
export type Round<E extends object = object> = E & {
    readonly activation: skills.ActivationRef | null;
};

export interface ReplacementBehavior<
    P extends object,
    E extends object,
    H extends object,
    T extends Unit = Unit & Vitality,
> extends ReleaseCallbacks<P, State<Round<E>, T>, H> {
    readonly prepare: actions.ActionCallback<
        P,
        State<Round<E>, T>,
        H,
        Result<Prepared<E, T> | null>
    >;
}

export interface ReplacementDefinition<
    P extends object,
    E extends object,
    H extends skills.SkillCapability,
    T extends Unit = Unit & Vitality,
> extends ActionSlot<P> {
    readonly normal: ReplacementBehavior<P, E, H, T>;
    readonly enhanced: ReplacementBehavior<P, E, H, T> & {
        /** Pure existence check for this behavior's own target policy. */
        readonly hasTarget: (
            battle: BattleState,
            self: Unit & actions.ActionCapability & H,
        ) => boolean;
    };
    readonly skill: {
        readonly id: string;
        readonly cost: number;
        readonly sp: skills.SpDefinition;
    };
}

export function refundSingleTargetOnLoss(
    cost: number,
): NonNullable<ReplacementBehavior<object, object, skills.SkillCapability>["onRelease"]> {
    return (battle, host, self, action) => {
        const { round, clock } = self.state;
        if (canReceiveHp(battle, round.targets[0])) {
            return battle;
        }

        const first = clock.nextTrigger === 1;
        const refund = first && round.data.activation?.get(battle)?.lifecycle === "ACTIVE";
        if (first) {
            battle = actions.clearCooldown(battle, action);
        }

        battle = actions.cancel(battle, ref(self), "NO_TARGET");

        return refund && host.get(battle)?.lifecycle === "ACTIVE"
            ? skills.modify(battle, host, cost, true).state
            : battle;
    };
}

/** One attack clock, one choice of behavior per actual attack opportunity. */
export function create<
    P extends object,
    E extends object,
    H extends skills.SkillCapability,
    T extends Unit = Unit & Vitality,
>(definition: ReplacementDefinition<P, E, H, T>) {
    const { normal, enhanced, skill } = definition;

    const behavior = (activation: skills.ActivationRef | null) =>
        activation === null ? normal : enhanced;

    const action = createPrepared<P, Round<E>, H, T>({
        ...definition,
        prepare(battle, host, self) {
            const actionRef = ref(self);
            const activated = skills.activate(battle, ref(host.get(battle)!.skill), null);
            battle = activated.state;
            const activation = activated.value;
            if (
                activation !== null &&
                (activation.get(battle)?.lifecycle !== "ACTIVE" ||
                    !actions.canStart(battle, actionRef))
            ) {
                return { state: skills.finish(battle, activation), value: null };
            }

            const prepared = behavior(activation).prepare(battle, host, actionRef.get(battle)!);
            battle = prepared.state;

            if (
                prepared.value?.targets[0] === undefined ||
                (activation !== null &&
                    (activation.get(battle)?.lifecycle !== "ACTIVE" ||
                        !actions.canStart(battle, actionRef)))
            ) {
                return {
                    state: activation === null ? battle : skills.finish(battle, activation),
                    value: null,
                };
            }

            return {
                state: battle,
                value: {
                    ...prepared.value,
                    ...(activation !== null && { variant: prepared.value.variant ?? skill.id }),
                    data: { ...prepared.value.data, activation },
                },
            };
        },
        onStart(battle, host, self, action) {
            return (
                behavior(self.state.round.data.activation).onStart?.(battle, host, self, action) ??
                battle
            );
        },
        onRelease(battle, host, self, action) {
            return (
                behavior(self.state.round.data.activation).onRelease?.(
                    battle,
                    host,
                    self,
                    action,
                ) ?? battle
            );
        },
        output(battle, host, self, action, segmentIndex) {
            return behavior(self.state.round.data.activation).output(
                battle,
                host,
                self,
                action,
                segmentIndex,
            );
        },
        afterOutput(battle, host, self, action) {
            return (
                behavior(self.state.round.data.activation).afterOutput?.(
                    battle,
                    host,
                    self,
                    action,
                ) ?? battle
            );
        },
        canFinish(battle, host, self, action) {
            return (
                behavior(self.state.round.data.activation).canFinish?.(
                    battle,
                    host,
                    self,
                    action,
                ) ?? true
            );
        },
        onEnd(battle, host, self, action, end) {
            const activation = self.state.round.data.activation;
            battle = behavior(activation).onEnd?.(battle, host, self, action, end) ?? battle;

            return activation === null ? battle : skills.finish(battle, activation);
        },
    });

    const skillDefinition: skills.Definition<object, object, H & actions.ActionCapability> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "CONTENT",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const unit = host.get(battle)!;
                const current = unit.action.actions.get(definition.id)!;

                return actions.canStart(battle, ref(current)) && enhanced.hasTarget(battle, unit);
            },
        },
    };

    return { action, skill: skillDefinition };
}
