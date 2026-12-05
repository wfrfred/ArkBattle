import { update as updateUnit } from "../../unit/operations.js";
import * as modifier from "../../common/modifier.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { optional } from "../../unit/change.js";

export const sluggish: Definition<object, Unit> = {
    id: "control/sluggish",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/sluggish`,
                    group: { id: "@control/sluggish", priority: 0 },
                    value: [modifier.create({ finalScaler: 0.2 })],
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.removeSpeedContribution(`@effect/${self.id}/sluggish`),
            ),
        ),
};
