import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasRank, profession } from "../../../../../core/unit/capability/classification/index.js";
import { hasLocomotion, isMoving } from "../../../../../core/unit/capability/locomotion/index.js";
import { isUnbalanced } from "../../../../../core/unit/capability/shifting/shiftable.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type AttackTiming,
} from "../../../../common/actions/attack.js";
import { launcher } from "../attack.js";
import type { Program } from "../magazine.js";
import { targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { SnowHunter } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

const timing: AttackTiming = {
    type: "SCALED",
    beginTicks: 5,
    durationTicks: 20,
    minScale: 0,
    maxScale: null,
    triggers: [
        { type: "RELEASE", offsetTicks: 1 },
        { type: "OUTPUT", offsetTicks: 1 + 0.18 * 30 },
    ],
};

const isTrap = profession(["TRAP"], true);

function createCast(skill: Skill, traitScale: number) {
    const launch = launcher<SnowHunter>("snow-hunter/special-arrow", (battle, target) => {
        // Ranked identifies the currently supported Enemy base, not every stationary unit.
        const still =
            hasRank(target) &&
            (!hasLocomotion(target) || !isMoving(battle, target)) &&
            !isUnbalanced(target);

        return traitScale * (still || isTrap(target) ? skill.stillScale : skill.movingScale);
    });

    return createPrepared<object, { readonly activation: skills.ActivationRef }, SnowHunter>({
        id: "snow-hunter/s2",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              hitType: "PHYSICAL",
                              targets: targets(battle, unit),
                              timing,
                              data: { activation: ref(active) },
                          }
                        : null,
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            let target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                const [replacement] = targets(battle, host.get(battle)!);
                if (replacement === undefined) {
                    return battle;
                }

                target = replacement;
                battle = actions.setExecutionState(battle, ref(self), {
                    ...self.state,
                    round: { ...self.state.round, targets: [target] },
                });
            }

            return launch(battle, host, target, roundHit(self.state.round));
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
}

export function createS2(skill: Skill, traitScale: number, magazine: Program<SnowHunter>) {
    const action = createCast(skill, traitScale);
    const definition: skills.Definition<object, object, SnowHunter> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => targets(battle, host.get(battle)!).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = magazine.leave(battle, host);
                const started = actions.start(battle, ref(source.action.actions.get(action)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const execution = host.get(battle)?.action.actions.get(action)?.execution;

                return execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                    ? actions.cancel(battle, ref(execution), "INTERRUPTED")
                    : battle;
            },
        },
    };

    return { action, skill: definition };
}
