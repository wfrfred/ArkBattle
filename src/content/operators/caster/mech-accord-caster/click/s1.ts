import type { State as BattleState } from "../../../../../core/battle/index.js";
import { initialDrones, type DroneSlots } from "../drone.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

import * as modifier from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";

import { artsHit, createNormal, paired } from "../attack.js";
import { createNormalVolley, normalTiming } from "./attack.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const normal = createNormalVolley<DroneSlots>(parameters);
    const enhanced = paired<Click, DroneSlots>(
        parameters,
        "projectile_chr_cammou_s1",
        "projectile_chr_cammou_funnel_s1",
        artsHit,
    );
    const action = createNormal<Click, DroneSlots>(
        () => initialDrones(1),
        (battle, unit, target, action, attackHit) =>
            (unit.skill.activation === null ? normal : enhanced)(
                battle,
                unit,
                target,
                action,
                attackHit,
            ),
        normalTiming,
    );
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME" as const, durationTicks: skill.durationTicks },
        }),
    };
    const attack = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ multiplier: skill.attackBonus })],
    });
    const remove = offense.removeAttackContribution(skill.id);

    const definition: Definition<object, object, Click> = {
        ...base,
        activation: {
            ...activation,
            onStart: (battle, host) => update(battle, host, attack),
            onEnd: (battle, host) => update(battle, host, remove),
        },
    };

    return { action, skill: definition };
}
