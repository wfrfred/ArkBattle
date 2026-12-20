import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import type { Definition } from "../../../../core/effect/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { hasLocomotion, isMoving } from "../../../../core/unit/capability/locomotion/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import { dealSpeedDamage } from "../../mechanics/charge.js";

export function crash(scale: number) {
    const contact: Definition<object, Unit & Vitality> = {
        id: "raging-boar/contact",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const source = self.source?.get(battle);
            if (source === undefined || !hasLocomotion(source) || !isMoving(battle, source)) {
                return battle;
            }

            return dealSpeedDamage(battle, source, self.ref.host, null, {
                type: "PHYSICAL",
                scale,
                hitRecovery: true,
            });
        },
    };

    return auraOnEntry(
        contactAura(
            "raging-boar/crash",
            contact,
            circle(0.5),
            (battle, source, target): target is Unit & Vitality =>
                targeting.damage(source)(battle)(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                targeting.inLayers(["GROUND", "AIR"])(target) &&
                get(battle.battlefield.map, World.toTile(target.position))?.state.elevation ===
                    "LOWLAND",
        ),
    );
}
