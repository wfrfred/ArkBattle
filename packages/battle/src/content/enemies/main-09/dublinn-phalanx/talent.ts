import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import { enemyId, proId, type Parameters } from "./parameters.js";

export function formation({ rangeRadius, defenseBonus }: Parameters) {
    const defense: Definition<object, Unit & vitality.Vitality> = {
        id: "dublinn-phalanx/defense",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ addition: defenseBonus })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };

    return auraOnEntry(
        contactAura(
            "dublinn-phalanx/formation",
            defense,
            circle(rangeRadius),
            (battle, source, target): target is Unit & vitality.Vitality =>
                ref(source) !== ref(target) &&
                (target.definition.id === enemyId || target.definition.id === proId) &&
                side(source.side.value)(target) &&
                vitality.living(target) &&
                targeting.inLayers(["GROUND", "AIR"])(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                allowsRestrictions(battle, source)(target),
        ),
    );
}
