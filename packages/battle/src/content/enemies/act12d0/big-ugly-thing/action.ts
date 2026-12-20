import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { create, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { blockerStrike, type Host } from "../../common/attack.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { shoot } from "./projectile.js";

export function melee(multiplier: number) {
    return create<Host>({
        ...blockerStrike("normal-attack", "PHYSICAL", {
            durationTicks: 45,
            releaseTicks: 17,
            maxScale: 1,
        }),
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
                    applyWay: "NONE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, host.get(battle)!), multiplier },
                    },
                }),
            ).state;
        },
    });
}

export const ranged = create<Host>({
    id: "ranged-attack",
    normalAttack: true,
    hitType: "PHYSICAL",
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    timing: {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 45,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks: 21 }],
    },
    select: (battle, host) => ({
        state: battle,
        value: selectRangedTarget(battle, host.get(battle)!, 2.5, ["GROUND"]),
    }),
    onStart: faceTarget,
    output: shoot,
});
