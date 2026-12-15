import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";

type Recipient = Unit & vitality.Vitality;

export function regeneration(id: string, amount: number): Definition<object, Recipient> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: amount })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
            ),
    };
}
