import { update as updateUnit } from "../../unit/operations.js";
import * as modifier from "../../common/modifier.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { optional } from "../../unit/change.js";

function sluggishContribution(
    id: string,
    priority: number,
    scale: number,
): Definition<object, Unit> {
    return {
        id,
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
                        group: { id: "@control/sluggish", priority },
                        value: [modifier.create({ finalScaler: scale })],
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
}

export type SluggishDefinition = Definition<object, Unit>;

export const sluggish: SluggishDefinition = sluggishContribution("control/sluggish", 0, 0.2);

export type SluggishImmunityDefinition = Definition<object, Unit>;

export const sluggishImmunity: SluggishImmunityDefinition = sluggishContribution(
    "immunity/sluggish",
    10,
    1,
);
