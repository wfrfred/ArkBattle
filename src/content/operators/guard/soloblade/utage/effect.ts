import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/unit.js";
import type { Parameters } from "./parameters.js";

export function coldBlood(
    parameters: NonNullable<Parameters["coldBlood"]>,
): Definition<object, Unit & vitality.Vitality & offense.Offense> {
    const id = "utage/cold-blood";

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/${id}`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.setAttackContribution({
                        id: key,
                        group: null,
                        value: [modifier({ multiplier: parameters.attack })],
                    }),
                    vitality.setContribution("defense", {
                        id: key,
                        group: null,
                        value: [modifier({ multiplier: parameters.defense })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/${id}`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(key),
                    vitality.removeContribution("defense", key),
                ),
            );
        },
    };
}
