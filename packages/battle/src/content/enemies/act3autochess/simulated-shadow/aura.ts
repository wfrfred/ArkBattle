import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Definition } from "../../../../core/effect/index.js";
import { blocker, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";

export function aura({ radius, blockCount }: Parameters) {
    const id = "simulated-shadow/block-count";
    const reduction: Definition<object, Unit & Blocker> = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                blocker.setCapacityContribution({
                    id: `@effect/${self.id}/capacity`,
                    group: null,
                    value: [{ type: "ADD", value: blockCount }],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                blocker.removeCapacityContribution(`@effect/${self.id}/capacity`),
            ),
    };

    return auraOnEntry(
        contactAura(
            "simulated-shadow/aura",
            reduction,
            circle(radius),
            (battle, source, target): target is Unit & Blocker =>
                blocker.hasBlocker(target) &&
                targeting.damage(source)(battle)(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                targeting.inLayers(["GROUND", "AIR"])(target),
        ),
    );
}
