import { cardForUnit } from "../../battle/deployment/query.js";
import type { State as BattleState } from "../../battle/state.js";
import { assertNonnegativeNumber, assertPositiveSafeInteger } from "../../common/assert.js";
import { create as modifier } from "../../common/modifier.js";
import type { Ref } from "../../common/ref.js";
import type { StackDefinition } from "../../effect/definition.js";
import type { StackEffect } from "../../effect/effect.js";
import { removeRateContribution, setRateContribution } from "../../effect/operations.js";
import { stacks } from "../../effect/query.js";
import * as action from "../../unit/capability/action/attributes.js";
import { hasAction } from "../../unit/capability/action/capability.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { compose, optional } from "../../unit/change.js";
import { update } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";
import { hasEffectiveEffect } from "./rules.js";

const SLOW_DOWN = "control/slow-down";

export interface SlowDownParameters {
    readonly key: string;
    readonly ratioPerStack: number;
    readonly maxStacks: number;
}

export type SlowDownDefinition = StackDefinition<object, Unit>;

export function isSlowedDown(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, { id: SLOW_DOWN });
}

export function slowDown({
    key,
    ratioPerStack,
    maxStacks,
}: SlowDownParameters): SlowDownDefinition {
    if (key.length === 0) {
        throw new TypeError("slowdown key must be nonempty");
    }

    assertNonnegativeNumber(ratioPerStack, "slowdown per stack");
    assertPositiveSafeInteger(maxStacks, "slowdown stack limit");

    function apply(battle: BattleState, self: StackEffect<object, Unit>): BattleState {
        const strength = ratioPerStack * stacks(self);
        const id = `@effect/${self.id}/slow-down`;
        const group = { id: SLOW_DOWN, priority: strength };
        const entry = { id, group, value: [modifier({ multiplier: -strength })] };

        battle = setRateContribution(battle, self.ref.host, {
            id,
            group,
            value: {
                applies: (_, target) => target.resistable && target.definition.id !== SLOW_DOWN,
                factor: () => Math.max(0, 1 - strength),
            },
        });

        return update(
            battle,
            self.ref.host,
            compose(
                optional(locomotion.hasLocomotion, locomotion.setSpeedContribution(entry)),
                optional(
                    hasAction,
                    compose(
                        action.setSpeedContribution(entry),
                        action.setTimeRateContribution(entry),
                    ),
                ),
            ),
        );
    }

    return {
        id: SLOW_DOWN,
        group: {
            id: `${SLOW_DOWN}/${key}`,
            type: "STACK",
            merge: (current) => current + 1,
            partition: (battle, source) =>
                source === null ? null : (cardForUnit(battle, source) ?? source),
            maxCount: maxStacks,
            maxEffectiveCount: null,
            refreshAtMax: true,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable(battle, self) {
            const id = `@effect/${self.id}/slow-down`;
            battle = removeRateContribution(battle, self.ref.host, id);

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(locomotion.hasLocomotion, locomotion.removeSpeedContribution(id)),
                    optional(
                        hasAction,
                        compose(
                            action.removeSpeedContribution(id),
                            action.removeTimeRateContribution(id),
                        ),
                    ),
                ),
            );
        },
    };
}
