import { ref } from "../../../../../core/common/ref.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { melee } from "../../../../common/targeting.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { doubleStrike, normalBehavior } from "../attack.js";
import { strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Irene } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Irene>({
        ...normalMeleeSlot,
        skill,
        normal: normalBehavior(14, 17),
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare(battle, host) {
                const source = host.get(battle)!;
                const timing = doubleStrike(39, source.occupancy.direction === "UP" ? 12 : 11, 20);

                return {
                    state: battle,
                    value: {
                        timing,
                        hitType: "PHYSICAL",
                        data: {},
                        targets: melee(battle, source, resolveRange(source), 1),
                    },
                };
            },
            onStart: faceTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self, _action, index) {
                const { round } = self.state;

                return strike(battle, host, ref(self), round.targets, {
                    attackHit: roundHit(round),
                    family: "DURING_SKILL",
                    scale: skill.scale,
                    levitateTicks: index === 0 ? skill.levitateTicks : 0,
                    maxWeight: null,
                });
            },
        },
    });
}
