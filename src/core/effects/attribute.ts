import { assert } from "../common/assert.js";
import { create as modifier } from "../common/modifier.js";
import type { Definition } from "../effect/index.js";
import * as offense from "../unit/capability/offense/index.js";
import { update, type Unit } from "../unit/index.js";

export function weaken(ratio: number): Definition<object, Unit & offense.Offense> {
    assert(
        Number.isFinite(ratio) && ratio >= 0 && ratio <= 1,
        "weaken ratio must be in [0, 1]",
        RangeError,
    );

    return {
        id: "attribute/weaken",
        group: { id: "attribute/weaken", type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler: 1 - ratio })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
}
