import { beforeReceive } from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { duration, install, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function retaliation({ speedPenalty, durationTicks }: Parameters) {
    const id = "sarkaz-bone-guard-leader/attack-speed";
    const debuff: Definition<object, Unit & action.ActionCapability> = {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ addition: speedPenalty })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };

    return Hooks.empty().set(beforeReceive, {
        id,
        priority: 0,
        invoke(battle, { request }, pending) {
            const guard = request.target.get(battle);
            const source = request.source?.get(battle);
            if (
                guard !== undefined &&
                hasSide(guard) &&
                source !== undefined &&
                action.hasAction(source) &&
                targeting.damage(guard)(battle)(source) &&
                targeting.inLayers(["GROUND", "AIR"])(source) &&
                targeting.inCategories(["DEFAULT"])(source)
            ) {
                battle = install(battle, ref(source), debuff, {
                    source: request.target,
                    scopes: [],
                    expiration: duration(durationTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: pending };
        },
    });
}
