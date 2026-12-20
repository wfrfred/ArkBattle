import { ref, type Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { setExecutionState } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { createLauncher } from "./projectile.js";

interface Round {
    readonly shot: Ref<projectiles.Projectile> | null;
}

export function createAttack(parameters: Parameters) {
    const select = selectBlockerOrRangedTarget(parameters.rangeRadius, ["GROUND", "AIR"]);
    const launch = createLauncher(parameters);

    return createPrepared<object, Round, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const { state, value: targets } = select(battle, host);

            return {
                state,
                value: {
                    targets,
                    hitType: "ARTS",
                    data: { shot: null },
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 66,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: 37 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const source = host.get(battle)!;
            const { state, value: shot } = launch(battle, host, round.targets[0], {
                source,
                power: resolveAttack(battle, source),
                attackHit: roundHit(round),
            });
            const current = ref(self).get(state);

            return current?.lifecycle === "ACTIVE"
                ? setExecutionState(state, ref(self), {
                      ...current.state,
                      round: { ...current.state.round, data: { shot } },
                  })
                : state;
        },
        canFinish: (battle, _host, self) => self.state.round.data.shot?.get(battle) === undefined,
        onEnd(battle, _host, self) {
            const { shot } = self.state.round.data;

            return shot?.get(battle)?.lifecycle === "ACTIVE"
                ? projectiles.remove(battle, shot, "EXPLICIT")
                : battle;
        },
    });
}
