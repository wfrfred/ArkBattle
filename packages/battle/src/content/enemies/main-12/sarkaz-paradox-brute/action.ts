import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { setState } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

export function createSpecial({ scale, cost }: Parameters) {
    return createPrepared<{ readonly spent: boolean }, object, Host & skills.SkillCapability>({
        id: "AOEAttack",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: { spent: false } }),
        prepare(battle, host, self) {
            const targets = selectBlocker(battle, host.get(battle)!);
            if (self.state.spent || targets.length === 0) {
                return { state: battle, value: null };
            }

            const paid = skills.pay(battle, host, cost);

            return {
                state: paid.state,
                value:
                    paid.value.type !== "APPLIED"
                        ? null
                        : {
                              targets,
                              hitType: "PHYSICAL",
                              data: {},
                              timing: {
                                  type: "SCALED",
                                  beginTicks: 0,
                                  durationTicks: 55,
                                  minScale: 0.1,
                                  maxScale: 1,
                                  triggers: [{ type: "RELEASE", offsetTicks: 21 }],
                              },
                          },
            };
        },
        onStart(battle, host, self, action) {
            return faceTarget(setState(battle, action, { spent: true }), host, self);
        },
        output(battle, host, self) {
            const { round } = self.state;
            const primary = round.targets[0];
            if (!canReceiveHp(battle, primary)) {
                return battle;
            }

            const center = primary.get(battle)!.position;
            const targets = all(battle)
                .filter(targeting.damage(host.get(battle)!)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(center, [
                        { type: "BOX", offset: [0, 0], halfExtents: [1.5, 0.5] },
                        { type: "BOX", offset: [0, 0], halfExtents: [0.5, 1.5] },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const source = host.get(battle)!;
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "PHYSICAL",
                            attack: { power: resolveAttack(battle, source), multiplier: scale },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    });
}
