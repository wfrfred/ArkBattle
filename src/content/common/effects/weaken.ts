import { create as modifier } from "../../../core/common/modifier.js";
import type { Definition } from "../../../core/effect/index.js";
import * as offense from "../../../core/unit/capability/offense/index.js";
import { update, type Unit } from "../../../core/unit/index.js";

export function weaken(ratio: number): Definition<object, Unit & offense.Offense> {
    return {
        id: "attribute/weaken",
        group: { id: "attr-down/attack", type: "DEFAULT", priority: -ratio },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + ratio })],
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
