import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";

export type Holder = Unit & offense.Offense & vitality.Vitality;

export function attackBonus(multiplier: number): Definition<object, Holder> {
    return {
        id: "londinium-equipment/blade",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ multiplier })],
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

export function defenseBonus(multiplier: number): Definition<object, Holder> {
    return {
        id: "londinium-equipment/vest",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ multiplier })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };
}
