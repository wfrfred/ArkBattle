import { ref } from "../../../../../../core/common/ref.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type AttackTiming,
} from "../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import { selectTargets } from "../../targeting.js";
import type { Parameters } from "../parameters.js";
import type { Greyy2 } from "../unit.js";
import { launcher } from "./projectile.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

const timing: AttackTiming = {
    type: "FIXED",
    durationTicks: 38,
    triggers: [{ type: "RELEASE", offsetTicks: 24 }],
};

function createCast(skill: Skill) {
    const launch = launcher(skill);

    return createPrepared<object, { readonly activation: skills.ActivationRef }, Greyy2>({
        id: "greyy-the-lightningbearer/s2",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              hitType: "ARTS",
                              targets: selectTargets(battle, source),
                              timing,
                              data: { activation: ref(active) },
                          }
                        : null,
            };
        },
        onStart: faceTarget,
        onRelease(battle, host, self, action) {
            const original = self.state.round.targets[0];
            if (canReceiveHp(battle, original)) {
                return battle;
            }

            const [target] = selectTargets(battle, host.get(battle)!);
            if (target === undefined) {
                const cost = self.state.round.data.activation.get(battle)!.cost;
                battle = actions.cancel(
                    actions.clearCooldown(battle, action),
                    ref(self),
                    "NO_TARGET",
                );

                return skills.modify(battle, host, cost, true).state;
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...self.state.round, targets: [target] },
            });
        },
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return paidCast.endActivation(battle, activation, end);
        },
    });
}

function createSkill(
    skill: Skill,
    cast: ReturnType<typeof createCast>,
): skills.Definition<object, object, Greyy2> {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            accepts: (battle, host) => selectTargets(battle, host.get(battle)!).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                return paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
            },
        },
    };
}

export function createS2(skill: Skill) {
    const action = createCast(skill);

    return { action, skill: createSkill(skill, action) };
}
