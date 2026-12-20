import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { duration, install, type Definition } from "../../../../core/effect/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import type { Parameters } from "./parameters.js";

export function createRoar({ cooldownTicks, durationTicks, speedDown }: Parameters) {
    const id = "sankta-leviathan/attack-speed-down";
    const slow: Definition<object, Unit & action.ActionCapability> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id,
                    group: null,
                    value: [modifier({ addition: speedDown })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, action.removeSpeedContribution(id)),
    };
    const skill = create<object, object, Sided, "ROAR">({
        id: "roar",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        scalePeriod: null,
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 65,
                    triggers: [{ type: "ROAR", offsetTicks: 30 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger(battle, host) {
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        host.get(battle)!,
                        (rule) => rule === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(action.hasAction)
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (target.get(battle)?.lifecycle !== "ACTIVE") {
                    continue;
                }

                battle = install(battle, target, slow, {
                    source: host,
                    scopes: [],
                    expiration: duration(durationTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return battle;
        },
        onEnd: (battle, _host, _self, ability) => action.resetCooldown(battle, ability),
    });

    return silenceableAction(skill, "BLOCK_START");
}
