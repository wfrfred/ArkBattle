import type { State as BattleState } from "../battle/state.js";
import { cardForUnit } from "../battle/deployment/index.js";
import { assert, assertPositiveSafeInteger } from "../common/assert.js";
import { create as modifier } from "../common/modifier.js";
import {
    removeRateContribution,
    setRateContribution,
    stacks,
    type StackDefinition,
    type StackEffect,
} from "../effect/index.js";
import * as action from "../unit/capability/action/index.js";
import * as locomotion from "../unit/capability/locomotion/index.js";
import { compose, optional, update, type Unit } from "../unit/index.js";

export type SlowDownDefinition = StackDefinition<object, Unit>;

const GROUP = "attribute/slow-down";

export function slowDown(ratio: number, maxStacks: number): SlowDownDefinition {
    assert(
        Number.isFinite(ratio) && ratio >= 0 && ratio <= 1,
        "slow-down ratio must be in [0, 1]",
        RangeError,
    );
    assertPositiveSafeInteger(maxStacks, "slow-down maximum stacks");

    function refresh(battle: BattleState, self: StackEffect<object, Unit>): BattleState {
        const strength = ratio * stacks(self);
        const entry = {
            id: `@effect/${self.id}/slow-down`,
            group: { id: GROUP, priority: strength },
            value: [modifier({ multiplier: -strength })],
        };

        battle = setRateContribution(battle, self.ref.host, {
            id: entry.id,
            group: entry.group,
            value: {
                applies: (_battle, target) => target.definition.affectedByTimeRate === true,
                factor: () => Math.max(0, 1 - strength),
            },
        });

        return update(
            battle,
            self.ref.host,
            compose(
                optional(locomotion.hasLocomotion, locomotion.setSpeedContribution(entry)),
                optional(
                    action.hasAction,
                    compose(
                        action.setSpeedContribution(entry),
                        action.setTimeRateContribution(entry),
                    ),
                ),
            ),
        );
    }

    return {
        id: GROUP,
        group: {
            id: GROUP,
            type: "STACK",
            partition: (battle, source) =>
                source === null ? null : (cardForUnit(battle, source) ?? source),
            maxCount: maxStacks,
            maxEffectiveCount: null,
            refreshAtMax: true,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: refresh,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? refresh(battle, self) : battle,
        onDisable(battle, self) {
            const id = `@effect/${self.id}/slow-down`;

            battle = removeRateContribution(battle, self.ref.host, id);

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(locomotion.hasLocomotion, locomotion.removeSpeedContribution(id)),
                    optional(
                        action.hasAction,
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
