import { ref } from "../../../../../core/common/ref.js";
import {
    create as replacement,
    type ReplacementBehavior,
} from "../../../../common/actions/replacement.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { phase } from "../trait.js";
import { strike, targets, timing } from "./attack.js";
import { loseHp } from "./loss.js";
import type { Parameters } from "./parameters.js";
import type { Kazemaru } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const behavior = (
        scale: number,
        loss: boolean,
    ): ReplacementBehavior<object, object, Kazemaru> => ({
        prepare(battle, host) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value: {
                    data: {},
                    hitType: "PHYSICAL",
                    timing,
                    targets: targets(battle, unit, false),
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];

            return strike(
                battle,
                host,
                target,
                roundHit(self.state.round),
                scale,
                loss
                    ? (current) => {
                          const unit = host.get(current);

                          return unit?.lifecycle === "ACTIVE" && phase(current, host) === "BODY"
                              ? loseHp(
                                    current,
                                    host,
                                    resolveMaxHp(unit.definition.vitality, unit.vitality) *
                                        skill.hpRatio,
                                )
                              : current;
                      }
                    : undefined,
            );
        },
    });

    return replacement<object, object, Kazemaru>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: {} }),
        normal: behavior(1, false),
        enhanced: {
            ...behavior(skill.scale, true),
            hasTarget: (battle, self) =>
                phase(battle, ref(self)) === "BODY" && targets(battle, self, false).length > 0,
        },
        skill,
    });
}
