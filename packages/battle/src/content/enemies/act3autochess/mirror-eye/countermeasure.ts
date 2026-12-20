import { targetApplied } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { duration, install, type Definition } from "../../../../core/effect/index.js";
import { isSilenced } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { isRefracting } from "../../mechanics/refraction.js";
import type { Parameters } from "./parameters.js";

export function countermeasure({
    attackSpeed,
    durationTicks,
}: Parameters["countermeasure"]): Hooks {
    const debuff: Definition<object, Unit & action.ActionCapability> = {
        id: "mirror-eye/attack-speed-down",
        group: { id: "acrefm[atk-spd-down]", type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id: `@effect/${self.id}/attack-speed`,
                    group: null,
                    value: [modifier({ addition: attackSpeed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/attack-speed`),
            ),
    };

    return Hooks.empty().set(targetApplied, {
        id: "mirror-eye/countermeasure",
        priority: 0,
        invoke(battle, { request, basis }) {
            const source = request.source?.get(battle);
            if (
                request.nature !== "LOSS" &&
                basis.type === "ARTS" &&
                source?.lifecycle === "ACTIVE" &&
                action.hasAction(source) &&
                isRefracting(battle, request.target) &&
                !isSilenced(battle, request.target)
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

            return { state: battle, value: undefined };
        },
    });
}
