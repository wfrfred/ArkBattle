import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";

export function attackSpeedDown({ radius, speedMultiplier }: Parameters) {
    const id = "frost-drone/attack-speed-down";
    const child: Definition<object, Unit & action.ActionCapability> = {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ multiplier: speedMultiplier })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };

    const aura = contactAura(
        "frost-drone/aura",
        child,
        circle(radius),
        (battle, source, target): target is Unit & action.ActionCapability =>
            action.hasAction(target) &&
            targeting.damage(source)(battle)(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            targeting.inCategories(["DEFAULT"])(target),
    );

    return auraOnEntry(silenceable(aura));
}
