import { create as modifier } from "../../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    setIntervalContribution,
    removeIntervalContribution,
} from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { selectTargets } from "../attack.js";
import type { createNormal } from "./attack.js";
import { bounce } from "./bounce.js";
import type { Parameters } from "./parameters.js";
import type { Mantra } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const opening = startup.create("mantra/s2-startup", 8);
    const launch = bounce(skill);
    const delay = secondsToTicks(0.7);
    const action = createPrepared<object, object, Mantra>({
        id: "mantra/s2-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle, host) => ({
            state: battle,
            value: {
                targets: selectTargets(battle, host.get(battle)!, 1),
                hitType: "ARTS",
                data: {},
                timing: {
                    type: "FIXED",
                    durationTicks: delay,
                    triggers: [{ type: "RELEASE", offsetTicks: delay }],
                },
            },
        }),
        onStart: faceTarget,
        output: (battle, host, { state: { round } }) =>
            launch(battle, host, round.targets[0], roundHit(round)),
    });
    const interval = setIntervalContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.intervalDelta })],
    });
    const definition: Definition<object, object, Mantra> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, action);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, interval)
                    : battle;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, removeIntervalContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    };

    return { action, opening, skill: definition };
}
