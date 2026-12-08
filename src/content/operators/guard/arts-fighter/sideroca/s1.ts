import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";
import type { Sideroca } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host) {
                const unit = host.get(battle)!;
                const request: healing.Request = {
                    source: host,
                    target: host,
                    parameters: {
                        power: resolveMaxHp(unit.definition.vitality, unit.vitality) * skill.heal,
                        multiplier: 1,
                    },
                };

                return healing.applyHealing(
                    request,
                    healing.calculateHealing(battle, request, null),
                    null,
                ).state;
            },
        },
    } satisfies Definition<object, object, Sideroca>;
}
