import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, optional, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";

export function groundAura({ radius, speedBonus, resistanceBonus }: Parameters) {
    const id = "dazzling-chef/attribute-up";
    const child: Definition<object, Unit & vitality.Vitality> = {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("resistance", {
                        id: `@effect/${self.id}/resistance`,
                        group: null,
                        value: [modifier({ addition: resistanceBonus })],
                    }),
                    optional(
                        action.hasAction,
                        action.setSpeedContribution({
                            id: `@effect/${self.id}/speed`,
                            group: null,
                            value: [modifier({ addition: speedBonus })],
                        }),
                    ),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("resistance", `@effect/${self.id}/resistance`),
                    optional(
                        action.hasAction,
                        action.removeSpeedContribution(`@effect/${self.id}/speed`),
                    ),
                ),
            ),
    };

    return auraOnEntry(
        contactAura(
            "dazzling-chef/aura",
            child,
            circle(radius),
            (battle, source, target): target is Unit & vitality.Vitality =>
                side(source.side.value)(target) &&
                vitality.living(target) &&
                targeting.inLayers(["GROUND"])(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                allowsRestrictions(battle, source)(target),
        ),
    );
}
