import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { ReplacementBehavior } from "../../../common/actions/replacement.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { chargedStrike } from "../../mechanics/charged-strike.js";
import type { Parameters } from "./parameters.js";

function pair(
    first: number,
    second: number,
    multiplier: number,
): ReplacementBehavior<object, object, Host & SkillCapability> {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: selectBlocker(battle, host.get(battle)!),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 77,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [
                            { type: "RELEASE", offsetTicks: first },
                            { type: "OUTPUT", offsetTicks: second },
                        ],
                    },
                    hitType: "PHYSICAL",
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, host.get(battle)!), multiplier },
                    },
                }),
            ).state;
        },
    };
}

export function createAttack({ strike, scale }: Parameters) {
    return chargedStrike(strike, "MELEE", pair(25, 37, 1), {
        ...pair(21, 36, scale),
        hasTarget: (battle, self) => selectBlocker(battle, self).length > 0,
    });
}
