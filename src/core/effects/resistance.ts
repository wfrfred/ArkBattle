import { assertNonnegativeNumber } from "../common/assert.js";
import { removeRateContribution, setRateContribution, type Definition } from "../effect/index.js";
import type { Unit } from "../unit/unit.js";

export function resistance(ratio: number): Definition<object, Unit> {
    assertNonnegativeNumber(ratio, "status resistance ratio");

    if (ratio > 1) {
        throw new RangeError("status resistance ratio must be at most 1");
    }

    return {
        id: "status/resistance",
        group: { id: "status/resistance", type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            setRateContribution(battle, self.ref.host, {
                id: `@effect/${self.id}/resistance`,
                group: null,
                value: {
                    applies: (_battle, target) =>
                        target.componentOf === null &&
                        target.resistable &&
                        target.expiration.type === "DURATION",
                    factor: () => 1 / Math.max(0.001, 1 - ratio),
                },
            }),
        onDisable: (battle, self) =>
            removeRateContribution(battle, self.ref.host, `@effect/${self.id}/resistance`),
    };
}
