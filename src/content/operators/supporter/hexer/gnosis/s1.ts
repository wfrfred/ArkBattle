import { roundToEven } from "../../../../../core/common/math.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { Projectile } from "../../../../../core/projectile/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { withFollowUp } from "../../../common/attack.js";
import { candidates } from "../attack.js";
import { createNormal, missile } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Gnosis } from "./unit.js";

interface Volley {
    readonly shots: readonly Ref<Projectile>[];
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    ice: Parameters["ice"],
) {
    const normal = createNormal(ice);
    const launch = missile("projectile_chr_gnosis_s1", skill.scale, ice);

    return replacement.create<object, Volley, Gnosis>({
        id: normal.id,
        normalAttack: true,
        applyWay: normal.applyWay,
        period: normal.period,
        initialize: (state) => ({ state, value: {} }),
        skill,
        normal: {
            prepare(battle, host) {
                return {
                    state: battle,
                    value: {
                        targets: normal.select(battle, host).value,
                        timing: normal.timing,
                        hitType: "ARTS",
                        data: { shots: [] },
                    },
                };
            },
            onStart: faceTarget,
            output: normal.output,
        },
        enhanced: {
            hasTarget: (battle, self) => candidates(battle, self).some(() => true),
            prepare(battle, host) {
                const period = actions.resolveAttackPeriod(host.get(battle)!);
                const scale = Math.max(0.1, Math.min(1, period / 25));
                const timing = withFollowUp(
                    {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 25,
                        triggers: [{ type: "RELEASE", offsetTicks: 11 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    period,
                    "OUTPUT",
                    Math.max(1, roundToEven(6 * scale)),
                );

                return {
                    state: battle,
                    value: {
                        targets: normal.select(battle, host).value,
                        timing,
                        hitType: "ARTS",
                        data: { shots: [] },
                    },
                };
            },
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self) {
                const { round } = self.state;
                const target = round.targets[0];
                if (!canReceiveHp(battle, target)) {
                    return battle;
                }

                const shot = launch(battle, host, target, {
                    power: resolveAttack(battle, host.get(battle)!),
                    attackHit: roundHit(round),
                });
                const current = ref(self).get(shot.state);
                if (!shot.value || current?.lifecycle !== "ACTIVE") {
                    return shot.state;
                }

                const latest = current.state.round;
                const data = { ...latest.data, shots: [...latest.data.shots, shot.value] };

                return actions.setExecutionState(shot.state, ref(self), {
                    ...current.state,
                    round: { ...latest, data },
                });
            },
            canFinish: (battle, _host, self) =>
                self.state.round.data.shots.every((shot) => !shot.get(battle)),
        },
    });
}
