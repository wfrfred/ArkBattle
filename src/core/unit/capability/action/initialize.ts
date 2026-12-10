import { assertNonnegativeNumber } from "../../../common/assert.js";
import { ref } from "../../../common/ref.js";
import type { State as BattleState, Result } from "../../../battle/state.js";
import { resolvePeriod } from "./timing.js";
import type { Unit } from "../../unit.js";
import type { Action as ActionCapability } from "./capability.js";
import { createActionRef, type Action } from "./action.js";
import type { Definition } from "./definition.js";
import * as cooldown from "./cooldown.js";

export function initialize<P extends object, E extends object>(
    battle: BattleState,
    source: Unit & ActionCapability,
    definition: Definition<P, E, never>,
): Result<Action<P, E>> {
    if (definition.id.length === 0) {
        throw new TypeError("action definition identity must be nonempty");
    }

    const period = definition.period;

    if (period.type !== "ATTACK_SPEED") {
        assertNonnegativeNumber(period.ticks, "action period");
    }

    if (period.type === "TIME_RATE") {
        switch (period.mode) {
            case "DELTA":
                assertNonnegativeNumber(period.initialTicks, "action initial cooldown");
                break;

            case "PERIOD":
                break;

            default:
                throw new TypeError("unknown time rate cooldown mode");
        }
    }

    const initialized = definition.initialize(battle);

    return {
        state: initialized.state,
        value: {
            ref: createActionRef(ref(source)),
            definition,
            state: initialized.value,
            execution: null,
            cooldown:
                period.type === "TIME_RATE" && period.mode === "DELTA"
                    ? {
                          mode: "DELTA",
                          periodTicks: period.ticks,
                          remainingTicks: period.initialTicks,
                      }
                    : cooldown.initialize(
                          resolvePeriod(source, definition),
                          initialized.state.tick,
                      ),
        },
    };
}
