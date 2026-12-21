import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { sort } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, setHook, removeHook } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { artsHit } from "../attack.js";
import { attackMode } from "../mode.js";
import { primaryCandidates } from "../targeting.js";
import { withFinishingTouch, type Attack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Dusk } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: string,
    token: Parameters["freeling"],
) {
    const { id } = skill;
    const attack: Attack = {
        id: "dusk/s2-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        onStart: faceTarget,
        prepare(battle, host) {
            const targets = sort(primaryCandidates(battle, host.get(battle)!), hatred(battle));
            const main = targets[0];

            return {
                state: battle,
                value:
                    main === undefined
                        ? null
                        : {
                              hitType: "ARTS",
                              targets: targets.map(ref),
                              data: { origin: main.position },
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 15,
                                  triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                              },
                          },
            };
        },
        output(battle, host, self) {
            const execution = ref(self);
            const round = self.state.round;

            for (const target of round.targets) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = artsHit(battle, host, execution, target, 1, roundHit(round));
            }

            return battle;
        },
    };
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        setHook(sourceOutput, {
            id,
            priority: 0,
            invoke(battle, { request }, amount) {
                const target = request.target.get(battle);

                return {
                    state: battle,
                    value:
                        target && hpRatio(target) < skill.threshold ? amount * skill.scale : amount,
                };
            },
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
        removeHook(sourceOutput, id),
    );

    return {
        action: createPrepared(withFinishingTouch(attack, token)),
        definition: attackMode<Dusk>(skill, normal, attack.id, start, end),
    };
}
