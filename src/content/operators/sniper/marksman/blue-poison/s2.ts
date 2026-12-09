import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    resetAttack,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { targets } from "../targeting.js";
import { createLaunch, normal, normalTiming, slot } from "./attack.js";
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
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                targets: targets(battle, host.get(battle)!, 3),
                timing,
                data: {},
            },
        }),
        onStart: faceTarget,
        output(battle, host, self, _action, segmentIndex) {
            const receivers = self.state.round.targets;

            return launch(
                battle,
                host,
                segmentIndex === 0 ? receivers : [receivers[0]],
                roundHit(self.state.round),
            );
        },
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
