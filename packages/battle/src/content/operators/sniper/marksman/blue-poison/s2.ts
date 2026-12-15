import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    resetAttack,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { createLaunch, normal, normalTiming, slot, volley } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { BluePoison } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
) {
    const timing: ScaledAttackTiming =
        skill.times === 1
            ? normalTiming
            : {
                  ...normalTiming,
                  triggers: [
                      { type: "RELEASE", offsetTicks: 15 },
                      { type: "OUTPUT", offsetTicks: 21 },
                  ],
              };
    const launch = createLaunch(talent, 1);
    const standard = createPrepared<object, object, BluePoison>({
        ...slot,
        ...normal(launch),
    });
    const enhanced = createPrepared<object, object, BluePoison>({
        ...slot,
        id: "blue-poison/venom-spread",
        ...volley(launch, 3, timing, (locked, segmentIndex) =>
            segmentIndex === 0 ? locked : [locked[0]],
        ),
    });
    const definition: SkillDefinition<object, object, BluePoison> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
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
            onStart: (battle, host) =>
                resetAttack(
                    update(
                        battle,
                        host,
                        offense.setAttackContribution({
                            id: skill.id,
                            group: null,
                            value: [modifier({ multiplier: skill.attack })],
                        }),
                    ),
                    host,
                    enhanced,
                ),
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    standard,
                ),
        },
    };

    return { normal: standard, enhanced, skill: definition };
}
