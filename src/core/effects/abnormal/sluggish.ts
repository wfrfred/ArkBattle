import { update as updateUnit } from "../../unit/operations.js";
import * as modifier from "../../common/modifier.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { optional } from "../../unit/change.js";

export type SluggishDefinition = Definition<object, Unit>;

export type SluggishImmunityDefinition = Definition<object, Unit>;

export const sluggish: SluggishDefinition = {
    id: "control/sluggish",
    group: { id: "control/sluggish", type: "DEFAULT", priority: 0 },
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/sluggish`,
                    group: null,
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

export const sluggishImmunity: SluggishImmunityDefinition = {
    id: "immunity/sluggish",
    group: { id: sluggish.id, type: "DEFAULT", priority: 10 },
    initialize: () => ({}),
};
