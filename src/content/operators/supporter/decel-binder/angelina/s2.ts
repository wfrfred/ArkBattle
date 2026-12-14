import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { volley } from "../action.js";
import { createLoop, disarm, enterMode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Angelina } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, slowTicks: number) {
    const action = createLoop(
        skill.id,
        volley({ id: "projectile_aglina_s2", warmupTicks: 0, flightTicks: 6 }, slowTicks, 1),
    );
    const bonus = units.compose(
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ finalScaler: skill.intervalScale })],
        }),
        units.setHook(sourceOutput, {
            id: skill.id,
            priority: 0,
            invoke: (state, _context, amount) => ({ state, value: amount * skill.damageScale }),
        }),
    );
    const remove = units.compose(
        actions.removeIntervalContribution(skill.id),
        units.removeHook(sourceOutput, skill.id),
    );

    const definition: Definition<object, object, Angelina> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                const activation = ref(active);
                battle = enterMode(battle, host, activation, bonus);

                return activation.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, skill.id)
                    : battle;
            },
            onEnd(battle, host) {
                return disarm(units.update(battle, host, remove), host);
            },
        },
    };

    return { action, skill: { definition } };
}
