import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { resetCooldown, setExecutionState } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import { inGiftRange } from "./gift.js";
import { createLauncher, type Chain } from "./projectile.js";

interface Round {
    readonly shot: Ref<projectiles.Projectile> | null;
}

export function createAttack(config: Chain, rangeRadius: number) {
    const select = selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]);
    const launch = createLauncher(config);
    const normal = config.type === "COLD";
    const attack = createPrepared<object, Round, Host>({
        id: normal ? "normal-attack" : "ChainBuff",
        normalAttack: normal,
        applyWay: "RANGED",
        period: normal
            ? { type: "ATTACK_SPEED" }
            : { type: "TIME_RATE", mode: "DELTA", ticks: config.cooldownTicks },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const selected = normal
                ? select(battle, host)
                : {
                      state: battle,
                      value: topK(inGiftRange(battle, source, rangeRadius), 1, hatred(battle)).map(
                          ref,
                      ),
                  };

            return {
                state: selected.state,
                value: {
                    targets: selected.value,
                    hitType: "ARTS",
                    data: { shot: null },
                    timing: normal
                        ? {
                              type: "SCALED",
                              beginTicks: 0,
                              durationTicks: 45,
                              minScale: 0.1,
                              maxScale: 1,
                              triggers: [{ type: "RELEASE", offsetTicks: 12 }],
                          }
                        : {
                              type: "FIXED",
                              durationTicks: 50,
                              triggers: [{ type: "RELEASE", offsetTicks: 14 }],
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
        onEnd(battle, _host, self, action) {
            const { shot } = self.state.round.data;

            battle =
                shot?.get(battle)?.lifecycle === "ACTIVE"
                    ? projectiles.remove(battle, shot, "EXPLICIT")
                    : battle;

            return normal ? battle : resetCooldown(battle, action);
        },
    });

    return normal ? attack : silenceableAction(attack, "BLOCK_START");
}
