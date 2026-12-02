import type { Result, State as BattleState } from "../../../core/battle/index.js";
import { ref } from "../../../core/common/ref.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as skills from "../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { createPrepared, type Prepared, type PreparedDefinition, type State } from "./attack.js";

/** The activation belongs to the round, not the current skill slot. */
export type Round<E extends object = object> = E & {
    readonly activation: skills.ActivationRef | null;
};

type Slot<P extends object, E extends object, H extends object> = Pick<
    PreparedDefinition<P, Round<E>, H>,
    "id" | "tags" | "period" | "applyWay" | "initialize"
>;

export type Behavior<P extends object, E extends object, H extends object> = Omit<
    PreparedDefinition<P, Round<E>, H>,
    keyof Slot<P, E, H> | "prepare"
> & {
    readonly prepare: actions.ActionCallback<P, State<Round<E>>, H, Result<Prepared<E> | null>>;
};

export interface Definition<
    P extends object,
    E extends object,
    H extends skills.SkillCapability,
> extends Slot<P, E, H> {
    readonly normal: Behavior<P, E, H>;
    readonly enhanced: Behavior<P, E, H> & {
        /** Pure existence check for this behavior's own target policy. */
        readonly hasTarget: (
            battle: BattleState,
            self: Unit & actions.ActionCapability & H,
        ) => boolean;
    };
    readonly skill: {
        readonly id: string;
        readonly cost: number;
        readonly trigger: skills.Trigger;
        readonly sp: skills.SpDefinition;
    };
}

/** One attack clock, one choice of behavior per actual attack opportunity. */
export function create<P extends object, E extends object, H extends skills.SkillCapability>(
    definition: Definition<P, E, H>,
) {
    const { normal, enhanced, skill } = definition;
    if (skill.trigger !== "AUTO") {
        throw new TypeError(`replacement attack requires AUTO skill ${skill.id}`);
    }

    const behavior = (activation: skills.ActivationRef | null) =>
        activation === null ? normal : enhanced;

    const action = createPrepared<P, Round<E>, H>({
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
                    data: { ...prepared.value.data, activation },
                },
            };
        },
        onStart(battle, host, self, action) {
            return (
                behavior(self.state.data.activation).onStart?.(battle, host, self, action) ?? battle
            );
        },
        onRelease(battle, host, self, action) {
            return (
                behavior(self.state.data.activation).onRelease?.(battle, host, self, action) ??
                battle
            );
        },
        output(battle, host, self, action) {
            return behavior(self.state.data.activation).output(battle, host, self, action);
        },
        afterOutput(battle, host, self, action) {
            return (
                behavior(self.state.data.activation).afterOutput?.(battle, host, self, action) ??
                battle
            );
        },
        onEnd(battle, host, self, action, end) {
            const activation = self.state.data.activation;
            battle = behavior(activation).onEnd?.(battle, host, self, action, end) ?? battle;

            return activation === null ? battle : skills.finish(battle, activation);
        },
    });

    const skillDefinition: skills.Definition<object, object, H & actions.ActionCapability> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: skill.trigger,
            autoSchedule: "CONTENT",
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
