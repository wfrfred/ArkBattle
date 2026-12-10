import type { State as BattleState } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import { assertNonnegativeSafeInteger } from "../../../common/assert.js";
import * as modifier from "../../../common/modifier.js";
import { install, type Definition } from "../../../effect/index.js";
import { duration, type Expiration } from "../../../effect/expiration.js";
import * as action from "../../../unit/capability/action/capability.js";
import {
    removeSpeedContribution,
    setSpeedContribution,
} from "../../../unit/capability/action/attributes.js";
import { optional } from "../../../unit/change.js";
import { update as updateUnit } from "../../../unit/operations.js";
import type { Unit } from "../../../unit/unit.js";

export const COLD_IMMUNITY_ID = "immunity/cold";

export const FROZEN_IMMUNITY_ID = "immunity/frozen";

export const coldSpeed: Pick<Definition<object, Unit>, "onEnable" | "onDisable"> = {
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                action.hasAction,
                setSpeedContribution({
                    id: `@effect/${self.id}/cold`,
                    group: { id: "@control/cold", priority: 0 },
                    value: [modifier.create({ addition: -30 })],
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(action.hasAction, removeSpeedContribution(`@effect/${self.id}/cold`)),
        ),
};

export function apply<S extends object>(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
    definition: Definition<S, Unit>,
): BattleState {
    assertNonnegativeSafeInteger(durationTicks, "cold duration ticks");

    if (durationTicks === 0 || target.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const expiration: Expiration = duration(durationTicks);

    return install(battle, target, definition, {
        source,
        scopes: [],
        expiration,
        resistable: true,
        durable: false,
        enabled: true,
    }).state;
}
