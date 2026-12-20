import * as targeting from "../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../core/common/modifier.js";
import type { Definition } from "../../../core/effect/index.js";
import { silenceable } from "../../../core/effects/abnormal/index.js";
import type { Hooks } from "../../../core/hook.js";
import { side } from "../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../core/unit/index.js";
import { contactAura } from "../../common/aura.js";
import { auraOnEntry, circle } from "../common/aura.js";

export function protectiveAura(
    id: string,
    radius: number,
    attribute: "defense" | "resistance",
    addition: number,
): Hooks {
    const child: Definition<object, Unit & vitality.Vitality> = {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution(attribute, {
                    id: `@effect/${self.id}/${attribute}`,
                    group: null,
                    value: [modifier({ addition })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution(attribute, `@effect/${self.id}/${attribute}`),
            ),
    };

    const aura = contactAura(
        `${id}-aura`,
        child,
        circle(radius),
        (battle, source, target): target is Unit & vitality.Vitality =>
            ref(source) !== ref(target) &&
            side(source.side.value)(target) &&
            vitality.living(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            targeting.inCategories(["DEFAULT", "DEVICE"])(target) &&
            allowsRestrictions(battle, source)(target),
    );

    return auraOnEntry(silenceable(aura));
}
