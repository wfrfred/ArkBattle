import { create as modifier } from "../../../../core/common/modifier.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { optional, update } from "../../../../core/unit/index.js";
import { duo, guardMask } from "../../mechanics/dublinn-duo.js";
import { createInvisibility } from "../../mechanics/invisibility.js";
import type { Parameters } from "./parameters.js";

export const invisibility = createInvisibility(secondsToTicks(3));

export function shadowblade({ rangeRadius, intervalChange }: Parameters) {
    return duo(guardMask, rangeRadius, {
        id: "dublinn-shadowblade/interval",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    action.hasAction,
                    action.setIntervalContribution({
                        id: `@effect/${self.id}/interval`,
                        group: null,
                        value: [modifier({ addition: intervalChange * TICKS_PER_SECOND })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    action.hasAction,
                    action.removeIntervalContribution(`@effect/${self.id}/interval`),
                ),
            ),
    });
}
