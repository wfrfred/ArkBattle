import { assertPositiveSafeInteger } from "../../../core/common/assert.js";

import {
    ref as executionRef,
    setExecutionState,
    type ActionCallback,
    type Execution,
} from "../../../core/unit/capability/action/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import {
    ref as activationRef,
    type ActivationRef,
    consume,
    check,
    type SkillCapability,
} from "../../../core/unit/capability/skill/index.js";

import {
    createWithState,
    type Attack,
    type Definition as AttackDefinition,
    type State as AttackState,
} from "./attack.js";
import type { SingleTiming } from "./timing.js";

export interface State {
    readonly activation: ActivationRef | null;
    readonly pendingCheck: boolean;
}

export type Definition<H extends object = object> = Omit<
    AttackDefinition<object, State, H & SkillCapability>,
    "timing"
> & {
    readonly timing:
        | SingleTiming
        | ActionCallback<object, AttackState<State>, H & SkillCapability, SingleTiming>;
    readonly ammoPerAction: number;
    readonly consumeAt: "RELEASE" | "AFTER_OUTPUT";
};

function spend(
    battle: BattleState,
    self: Execution<AttackState<State>>,
    amount: number,
): BattleState {
    const reference = executionRef(self);
    const current = reference.get(battle);
    if (current?.lifecycle !== "ACTIVE" || current.state.data.activation === null) {
        return battle;
    }

    const activation = current.state.data.activation;
    const pending = setExecutionState(battle, reference, {
        ...current.state,
        data: { ...current.state.data, pendingCheck: true },
    });
    // A successful consume publishes ammunition before dispatching its reentrant notification.
    const consumed = consume(pending, activation, amount);

    return consumed.value.type === "APPLIED" ? consumed.state : battle;
}

export function create<H extends object = object>(
    definition: Definition<H>,
): Attack<object, State, H & SkillCapability> {
    const amount = definition.ammoPerAction;
    const onRelease = definition.onRelease;
    const afterOutput = definition.afterOutput;
    const onEnd = definition.onEnd;
    assertPositiveSafeInteger(amount, "attack ammunition consumption");

    return createWithState<object, State, H & SkillCapability>({
        ...definition,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const activation = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value: {
                    activation:
                        activation?.duration.type === "AMMO" ? activationRef(activation) : null,
                    pendingCheck: false,
                },
            };
        },
        onRelease(battle, host, self, action) {
            battle = onRelease?.(battle, host, self, action) ?? battle;

            return definition.consumeAt === "RELEASE" ? spend(battle, self, amount) : battle;
        },
        afterOutput(battle, host, self, action) {
            battle = afterOutput?.(battle, host, self, action) ?? battle;

            if (definition.consumeAt === "AFTER_OUTPUT") {
                battle = spend(battle, self, amount);
            }

            const current = executionRef(self).get(battle);
            if (
                current?.lifecycle !== "ACTIVE" ||
                !current.state.data.pendingCheck ||
                current.state.data.activation === null
            ) {
                return battle;
            }

            battle = setExecutionState(battle, executionRef(current), {
                ...current.state,
                data: { ...current.state.data, pendingCheck: false },
            });

            return check(battle, current.state.data.activation);
        },
        onEnd(battle, host, self, action, end) {
            battle = onEnd?.(battle, host, self, action, end) ?? battle;
            const { activation, pendingCheck } = self.state.data;

            return pendingCheck && activation !== null ? check(battle, activation) : battle;
        },
    });
}
